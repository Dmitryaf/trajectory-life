import { reactive, shallowRef } from 'vue';
import { isProtectedDiary, linkBackupSeries, openDiarySession, type ProtectedDiary, type UnlockSecret } from './diaryProtection';
import { CloudOperationCancelledError } from './cloudOperation';

// Remember only the protection boundary and a small encrypted challenge for offline unlock.
// Never persist the opened key, password, recovery code or decrypted snapshot here.
const protectedOwners = reactive(new Set<string>());
const prefix = 'trajectory:protected-cloud:';
type Session = Pick<Awaited<ReturnType<typeof openDiarySession>>, 'read' | 'write'>;
const active = shallowRef<{ owner: string; session: Session; salt: string }>();
let pending: { owner: string; file: ProtectedDiary; revision: number } | undefined;
let generation = 0;

export function usesProtectedCloud(owner: string): boolean {
  if (!owner || owner === 'local') {
    return false;
  }
  if (protectedOwners.has(owner)) {
    return true;
  }
  try {
    return localStorage.getItem(prefix + owner) !== null;
  } catch {
    return false;
  }
}

export function cloudLocked(owner: string) {
  return usesProtectedCloud(owner) && active.value?.owner !== owner;
}

export async function linkCloudBackups(owner: string, password: string, code: string) {
  const current = active.value;
  if (!current || current.owner !== owner) {
    throw new CloudOperationCancelledError();
  }
  const proof = await current.session.write({ challenge: owner }, 1);
  const series = await linkBackupSeries(proof, owner, password, code);
  if (current !== active.value) {
    throw new CloudOperationCancelledError();
  }
  return series;
}

export async function verifyCurrentSecret(owner: string, secret: UnlockSecret) {
  const current = active.value;
  if (!current || current.owner !== owner) {
    throw new CloudOperationCancelledError();
  }
  const proof = await current.session.write({ challenge: owner }, 1);
  const { payload } = await openDiarySession(proof, secret, { purpose: 'cloud', owner, revision: 1 });
  if (current !== active.value || !payload || typeof payload !== 'object' || !('challenge' in payload) || payload.challenge !== owner) {
    throw new CloudOperationCancelledError();
  }
  return current.salt;
}

export function linkMatchesSession(owner: string, salt: string) {
  return active.value?.owner === owner && active.value.salt === salt;
}

export function lockCloud() {
  generation++;
  active.value = undefined;
  pending = undefined;
}

export function observeProtectionChange(event: StorageEvent) {
  if (event.key?.startsWith(prefix) && event.newValue !== null) {
    const owner = event.key.slice(prefix.length);
    protectedOwners.add(owner);
    if (active.value?.owner === owner) {
      try {
        const proof: unknown = JSON.parse(event.newValue);
        if (!isProtectedDiary(proof) || proof.keys.salt !== active.value.salt) {
          lockCloud();
        }
      } catch {
        lockCloud();
      }
    }
  }
}

export function checkCloudFormat(owner: string, payload: unknown) {
  if (
    payload &&
    typeof payload === 'object' &&
    'format' in payload &&
    typeof payload.format === 'string' &&
    payload.format.startsWith('trajectory-encrypted-')
  ) {
    protectedOwners.add(owner);
    if (!localStorage.getItem(prefix + owner)) {
      localStorage.setItem(prefix + owner, '1');
    }
  }
  if (cloudLocked(owner)) {
    throw new Error('В облаке защищённый дневник. Обмен остановлен до разблокировки.');
  }
}

export async function unlockCloud(owner: string, secret: UnlockSecret) {
  const turn = ++generation;
  const remote = pending?.owner === owner ? pending : undefined;
  const cache = localStorage.getItem(prefix + owner);
  if (!remote && (!cache || cache === '1')) {
    throw new Error('Подключитесь к сети, чтобы впервые открыть дневник.');
  }
  const revision = remote?.revision ?? 1;
  const file: unknown = remote?.file ?? JSON.parse(cache!);
  const { read, write, payload } = await openDiarySession(file, secret, { purpose: 'cloud', owner, revision }, !remote);
  if (!remote && (!payload || typeof payload !== 'object' || !('challenge' in payload) || payload.challenge !== owner)) {
    throw new Error('Проверка ключа не пройдена');
  }
  await rememberSession(owner, { read, write }, turn);
}

export async function activateVerifiedCloud(owner: string, session: Session, assertCurrent: () => void) {
  await rememberSession(owner, session, ++generation, assertCurrent);
}

async function rememberSession(owner: string, session: Session, turn: number, assertCurrent?: () => void) {
  const proof = await session.write({ challenge: owner }, 1, 'offline-challenge');
  assertCurrent?.();
  if (turn !== generation) {
    throw new CloudOperationCancelledError();
  }
  localStorage.setItem(prefix + owner, JSON.stringify(proof));
  pending = undefined;
  active.value = { owner, session, salt: proof.keys.salt };
  protectedOwners.add(owner);
}

export async function readCloudPayload(owner: string, revision: number, input: unknown): Promise<unknown> {
  if (isProtectedDiary(input) && active.value?.owner !== owner) {
    pending = { owner, revision, file: input };
  }
  checkCloudFormat(owner, input);
  if (!usesProtectedCloud(owner)) {
    return input;
  }
  if (!isProtectedDiary(input) || active.value?.owner !== owner) {
    throw new Error('Ожидался защищённый снимок дневника.');
  }
  const current = active.value;
  if (input.keys.salt !== current.salt) {
    lockCloud();
    pending = { owner, revision, file: input };
    throw new Error('Защита дневника изменилась. Откройте его заново.');
  }
  let result: unknown;
  try {
    result = await current.session.read(input, revision);
  } catch {
    throw new Error('Не удалось проверить защищённые записи. Синхронизация остановлена.');
  }
  if (current !== active.value) {
    throw new CloudOperationCancelledError();
  }
  return result;
}

export async function writeCloudPayload(owner: string, revision: number, payload: unknown): Promise<unknown> {
  checkCloudFormat(owner, payload);
  const current = active.value;
  if (!usesProtectedCloud(owner)) {
    return payload;
  }
  if (current?.owner !== owner) {
    throw new CloudOperationCancelledError();
  }
  const result = await current.session.write(payload, revision);
  if (current !== active.value) {
    throw new CloudOperationCancelledError();
  }
  return result;
}
