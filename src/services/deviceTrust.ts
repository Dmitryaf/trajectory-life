// Device-bound PRF protects a local recovery code. A synced credential is not
// sufficient evidence that the person is at the originally enrolled device.
const utf8 = new TextEncoder();
const random = (size: number) => crypto.getRandomValues(new Uint8Array(size));
const storageKey = (owner: string) => 'trajectory:trusted-device:v1:' + owner;
const encode = (value: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(value)));
const decode = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
type TrustRecord = { credential: string; nonce: string; generation: string; iv: string; protectedCode: string };

export function forgetDevice(owner: string) {
  localStorage.removeItem(storageKey(owner));
}
function load(owner: string): TrustRecord | undefined {
  try {
    const raw = localStorage.getItem(storageKey(owner));
    if (!raw || raw.length > 4096) {
      return;
    }
    const r = JSON.parse(raw);
    if ([r.credential, r.nonce, r.generation, r.iv, r.protectedCode].every((v) => typeof v === 'string' && v.length > 0)) {
      return r;
    }
  } catch {
    return;
  }
}
export function trustedGeneration(owner: string) {
  return load(owner)?.generation;
}
function binding(owner: string, record: Pick<TrustRecord, 'generation' | 'credential'>) {
  return utf8.encode(JSON.stringify(['trajectory-device-v1', location.origin, owner, record.generation, record.credential]));
}
async function localKey(record: Pick<TrustRecord, 'credential' | 'nonce'>, signal: AbortSignal) {
  const credential = await navigator.credentials.get({
    signal,
    publicKey: {
      challenge: random(32),
      userVerification: 'required',
      timeout: 60000,
      allowCredentials: [{ type: 'public-key', id: decode(record.credential), transports: ['internal'] }],
      extensions: { prf: { eval: { first: decode(record.nonce) } } },
    },
  });
  if (
    !(credential instanceof PublicKeyCredential) ||
    encode(credential.rawId) !== record.credential ||
    !(credential.response instanceof AuthenticatorAssertionResponse)
  ) {
    throw new Error('Подтверждение устройства отменено.');
  }
  const bytes = new Uint8Array(credential.response.authenticatorData);
  const flags = bytes[32];
  const output = credential.getClientExtensionResults().prf?.results?.first;
  // Require user presence and verification. Reject backup-eligible and backed-up credentials.
  if (bytes.length < 37 || (flags & 0x1d) !== 0x05 || !output || output.byteLength !== 32) {
    throw new Error('Нужен непереносимый ключ с подтверждением владельца.');
  }
  try {
    return await crypto.subtle.importKey('raw', output, 'AES-GCM', false, ['encrypt', 'decrypt']);
  } finally {
    if (output instanceof ArrayBuffer) {
      new Uint8Array(output).fill(0);
    }
  }
}
async function decrypt(owner: string, r: TrustRecord, key: CryptoKey) {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: decode(r.iv), additionalData: binding(owner, r) },
    key,
    decode(r.protectedCode),
  );
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(plain);
  } finally {
    new Uint8Array(plain).fill(0);
  }
}
export async function registerLocalDevice(owner: string, generation: string, code: string, signal: AbortSignal, guard: () => void) {
  guard();
  const created = await navigator.credentials.create({
    signal,
    publicKey: {
      rp: { name: 'Траектория' },
      user: { id: random(32), name: 'Восстановление дневника', displayName: 'Личное устройство' },
      challenge: random(32),
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
      attestation: 'none',
      timeout: 60000,
      extensions: { prf: {} },
    },
  });
  guard();
  if (!(created instanceof PublicKeyCredential) || !created.getClientExtensionResults().prf?.enabled) {
    throw new Error('Устройство не поддерживает локальный ключ.');
  }
  const record = {
    credential: encode(created.rawId),
    nonce: encode(random(32).buffer),
    generation,
    iv: encode(random(12).buffer),
    protectedCode: '',
  };
  const key = await localKey(record, signal);
  const plaintext = utf8.encode(code);
  try {
    record.protectedCode = encode(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv: decode(record.iv), additionalData: binding(owner, record) }, key, plaintext),
    );
  } finally {
    plaintext.fill(0);
  }
  if ((await decrypt(owner, record, key)) !== code) {
    throw new Error('Проверка устройства не пройдена.');
  }
  guard();
  signal.throwIfAborted();
  localStorage.setItem(storageKey(owner), JSON.stringify(record));
}
export async function recoverLocalCode(owner: string, signal: AbortSignal) {
  const r = load(owner);
  if (!r) {
    throw new Error('Устройство не подключено.');
  }
  const key = await localKey(r, signal);
  const code = await decrypt(owner, r, key);
  signal.throwIfAborted();
  if (load(owner)?.protectedCode !== r.protectedCode) {
    throw new Error('Доступ отозван.');
  }
  return { code, generation: r.generation };
}
