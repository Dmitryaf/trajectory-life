import { mnemonicToEntropy } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

// Version 1 fixes the algorithms and work factor. Never take a KDF cost from a file.
const format = 'trajectory-encrypted-v1';
const iterations = 600_000;
const utf8 = new TextEncoder();
const cipher = 'AES-GCM';

export type DiaryContext = { purpose: 'backup' } | { purpose: 'cloud'; owner: string; revision: number };
export type UnlockSecret = { password: string } | { recoveryCode: string };
type Box = { iv: string; data: string };
type KeySlots = { salt: string; password: Box; recovery: Box };
export type ProtectedDiary = { format: typeof format; keys: KeySlots; content: Box };

function encode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function decode(value: string, length?: number) {
  if (typeof value !== 'string' || (length && value.length !== 4 * Math.ceil(length / 3))) {
    throw new Error('Неверный формат');
  }
  const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
  if ((length && bytes.length !== length) || encode(bytes) !== value) {
    throw new Error('Неверный формат');
  }
  return bytes;
}

// Only the user-facing encoding changes. Existing v1 files wrap exactly the same 32 bytes.
function recoveryBytes(input: string) {
  const value = input.trim();
  const compact = value.replace(/\s/g, '');
  if (/^[A-Za-z0-9+/]{43}=?$/.test(compact)) {
    return decode(compact.slice(0, 43) + '=', 32);
  }
  // Accept recovery cards from the earlier word-based build.
  const words = value.toLowerCase().split(/\s+/);
  if (words.length !== 24) {
    throw new Error('Проверьте код восстановления.');
  }
  return mnemonicToEntropy(words.join(' '), wordlist);
}

function aad(context: DiaryContext, role: string, keys?: KeySlots) {
  if (context.purpose === 'cloud' && (!context.owner || !Number.isSafeInteger(context.revision) || context.revision < 1)) {
    throw new Error('Не указан владелец или версия');
  }
  const owner = context.purpose === 'cloud' ? context.owner : null;
  const revision = context.purpose === 'cloud' && keys ? context.revision : null;
  // Fixed field order survives JSONB reordering and authenticates both unlock methods.
  const slots = keys ? [keys.salt, keys.password.iv, keys.password.data, keys.recovery.iv, keys.recovery.data] : [];
  return utf8.encode(JSON.stringify([format, context.purpose, owner, role, revision, ...slots]));
}

function importKey(bytes: Uint8Array<ArrayBuffer>, usages: KeyUsage[] = ['encrypt', 'decrypt']) {
  return crypto.subtle.importKey('raw', bytes, cipher, false, usages);
}

async function passwordKey(password: string, salt: string, usages: KeyUsage[] = ['encrypt', 'decrypt']) {
  const key = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: decode(salt, 16), iterations, hash: 'SHA-256' },
    key,
    { name: cipher, length: 256 },
    false,
    usages,
  );
}

async function seal(key: CryptoKey, bytes: Uint8Array<ArrayBuffer>, additionalData: Uint8Array<ArrayBuffer>): Promise<Box> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const result = await crypto.subtle.encrypt({ name: cipher, iv, additionalData }, key, bytes);
  return { iv: encode(iv), data: encode(new Uint8Array(result)) };
}

async function open(key: CryptoKey, box: Box, additionalData: Uint8Array<ArrayBuffer>, length?: number) {
  const iv = decode(box.iv, 12);
  return new Uint8Array(await crypto.subtle.decrypt({ name: cipher, iv, additionalData }, key, decode(box.data, length)));
}

export function isProtectedDiary(value: unknown): value is ProtectedDiary {
  if (!value || typeof value !== 'object' || !('format' in value) || value.format !== format) {
    return false;
  }
  const { keys, content } = value as ProtectedDiary;
  const isBox = (box: Box) => typeof box?.iv === 'string' && typeof box?.data === 'string';
  return typeof keys?.salt === 'string' && isBox(keys.password) && isBox(keys.recovery) && isBox(content);
}

// Only the two encrypt-only keys and salt may be retained by the local scheduler.
// Every file uses a fresh content key, including successive copies of the same diary.
export type BackupWriter = { salt: string; passwordWrap: CryptoKey; recoveryWrap: CryptoKey };

async function prepareWriter(password: string) {
  if (!crypto.subtle) {
    throw new Error('Шифрование недоступно в этом браузере');
  }
  if (password.trim().length < 12) {
    throw new Error('Придумайте пароль из 12 или более символов');
  }
  const salt = encode(crypto.getRandomValues(new Uint8Array(16)));
  const passwordWrap = await passwordKey(password, salt, ['encrypt']);
  const recovery = crypto.getRandomValues(new Uint8Array(32));
  try {
    const recoveryWrap = await importKey(recovery, ['encrypt']);
    return { writer: { salt, passwordWrap, recoveryWrap }, recoveryCode: encode(recovery).slice(0, -1) };
  } finally {
    recovery.fill(0);
  }
}

async function protectWithWriter(payload: unknown, writer: BackupWriter, context: DiaryContext): Promise<ProtectedDiary> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  try {
    const keys = {
      salt: writer.salt,
      password: await seal(writer.passwordWrap, raw, aad(context, 'password')),
      recovery: await seal(writer.recoveryWrap, raw, aad(context, 'recovery')),
    };
    const content = await seal(await importKey(raw), utf8.encode(JSON.stringify(payload)), aad(context, 'content', keys));
    return { format, keys, content };
  } finally {
    raw.fill(0);
  }
}

export async function protectDiary(payload: unknown, password: string, context: DiaryContext) {
  const { writer, recoveryCode } = await prepareWriter(password);
  return { file: await protectWithWriter(payload, writer, context), recoveryCode };
}

// Local transition rehearsal only. A password change preserves the existing recovery
// slot. A compromised key or recovery code requires a full rotation instead.
export async function preparePasswordChange(
  file: ProtectedDiary,
  context: Extract<DiaryContext, { purpose: 'cloud' }>,
  current: string,
  next: string,
): Promise<ProtectedDiary> {
  if (next.trim().length < 12 || current === next) {
    throw new Error('Укажите новый пароль из 12 или более символов');
  }
  const { payload } = await openDiarySession(file, { password: current }, context);
  const updated = { ...context, revision: context.revision + 1 };
  const salt = encode(crypto.getRandomValues(new Uint8Array(16)));
  const wrap = await passwordKey(next, salt, ['encrypt']);
  const raw = await open(await passwordKey(current, file.keys.salt), file.keys.password, aad(context, 'password'), 48);
  try {
    const keys = {
      salt,
      password: await seal(wrap, raw, aad(updated, 'password')),
      recovery: { ...file.keys.recovery },
    };
    const content = await seal(await importKey(raw), utf8.encode(JSON.stringify(payload)), aad(updated, 'content', keys));
    const candidate = { format, keys, content } as const;
    await unlockDiary(candidate, { password: next }, updated);
    return candidate;
  } finally {
    raw.fill(0);
  }
}

const backup = { purpose: 'backup' } as const;

export async function prepareDiaryRotation(payload: unknown, password: string, context: Extract<DiaryContext, { purpose: 'cloud' }>) {
  const { writer, recoveryCode } = await prepareWriter(password);
  const file = await protectWithWriter(payload, writer, context);
  const freshBackup = await protectWithWriter(payload, writer, backup);
  const check = await unlockDiary(freshBackup, { recoveryCode }, backup);
  if (JSON.stringify(payload) !== JSON.stringify(check)) {
    throw new Error('Не удалось проверить новый файл.');
  }
  return { file, freshBackup, recoveryCode };
}

export async function prepareBackupSeries(password: string) {
  const { writer, recoveryCode } = await prepareWriter(password);
  // A non-diary challenge checks either recovery method without keeping any user text.
  const challenge = await protectWithWriter(null, writer, backup);
  await unlockDiary(challenge, { password }, backup);
  return { series: { writer, challenge }, recoveryCode };
}

export type BackupSeries = Awaited<ReturnType<typeof prepareBackupSeries>>['series'];

// The caller supplies an authenticated cloud challenge, never the diary itself.
// Linked writers retain encrypt-only keys. Files still use independent content keys.
export async function linkBackupSeries(proof: ProtectedDiary, owner: string, password: string, code: string): Promise<BackupSeries> {
  const context = { purpose: 'cloud', owner, revision: 1 } as const;
  for (const secret of [{ password }, { recoveryCode: code }]) {
    const payload = await unlockDiary(proof, secret, context);
    if (!payload || typeof payload !== 'object' || !('challenge' in payload) || payload.challenge !== owner) {
      throw new Error('Проверка ключа не пройдена');
    }
  }
  const salt = proof.keys.salt;
  const recovery = recoveryBytes(code);
  try {
    const writer = {
      salt,
      passwordWrap: await passwordKey(password, salt, ['encrypt']),
      recoveryWrap: await importKey(recovery, ['encrypt']),
    };
    return { writer, challenge: await protectWithWriter(null, writer, backup) };
  } finally {
    recovery.fill(0);
  }
}

export async function checkBackupCode(series: BackupSeries, code: string) {
  const read = await unlockDiary(series.challenge, { recoveryCode: code }, backup);
  if (read !== null) {
    throw new Error('Проверьте код восстановления копий.');
  }
}

export function protectNextBackup(payload: unknown, writer: BackupWriter) {
  return protectWithWriter(payload, writer, backup);
}

export async function unlockDiary(file: unknown, secret: UnlockSecret, context: DiaryContext): Promise<unknown> {
  const session = await openDiarySession(file, secret, context);
  return session.payload;
}

export async function openDiarySession(file: unknown, secret: UnlockSecret, context: DiaryContext, offlineChallenge = false) {
  if (!crypto.subtle) {
    throw new Error('Шифрование недоступно в этом браузере');
  }
  if (!isProtectedDiary(file)) {
    throw new Error('Неизвестный формат защищённой копии');
  }
  const { keys, content } = file;
  try {
    const raw =
      'password' in secret
        ? await open(await passwordKey(secret.password, keys.salt), keys.password, aad(context, 'password'), 48)
        : await open(await importKey(recoveryBytes(secret.recoveryCode)), keys.recovery, aad(context, 'recovery'), 48);
    try {
      const key = await importKey(raw);
      const read = async (input: ProtectedDiary, revision: number, role = 'content'): Promise<unknown> => {
        const scope = context.purpose === 'cloud' ? { ...context, revision } : context;
        const bytes = await open(key, input.content, aad(scope, role, input.keys));
        try {
          return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
        } finally {
          bytes.fill(0);
        }
      };
      const write = async (payload: unknown, revision: number, role = 'content'): Promise<ProtectedDiary> => {
        if (context.purpose !== 'cloud') {
          throw new Error('Для новой копии нужен отдельный ключ');
        }
        const encrypted = await seal(key, utf8.encode(JSON.stringify(payload)), aad({ ...context, revision }, role, keys));
        return { format, keys, content: encrypted };
      };
      return {
        payload: await read(
          { format, keys, content },
          context.purpose === 'cloud' ? context.revision : 1,
          offlineChallenge ? 'offline-challenge' : 'content',
        ),
        read,
        write,
      };
    } finally {
      raw.fill(0);
    }
  } catch {
    throw new Error('Не удалось открыть копию. Проверьте пароль или код восстановления и сам файл.');
  }
}
