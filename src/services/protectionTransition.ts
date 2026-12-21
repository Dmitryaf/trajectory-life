import type { SupabaseClient } from '@supabase/supabase-js';
import type { CloudOperationScope } from './cloudOperation';
import { activateVerifiedCloud, usesProtectedCloud, linkMatchesSession } from './cloudProtection';
import { isProtectedDiary, openDiarySession, type ProtectedDiary } from './diaryProtection';

const prefix = 'trajectory:protecting:';
const inFlight = new Set<string>();
const uncertain = 'Сервер пока не подтвердил переход. Сохраните код. До повторной проверки отправка записей остановлена.';

export function assertNoTransition(owner: string) {
  if (inFlight.has(owner) || localStorage.getItem(prefix + owner)) {
    throw new Error(uncertain);
  }
}

async function cancelTicket(client: SupabaseClient, owner: string, ticket: string) {
  const { data, error } = await client.rpc('diary_protection_ticket', { p_owner: owner, p_action: 'cancel', p_ticket: ticket });
  if (error || data !== ticket) {
    throw new Error(uncertain);
  }
}

function release(owner: string, ticket: string) {
  if (localStorage.getItem(prefix + owner) === ticket) {
    localStorage.removeItem(prefix + owner);
  }
}

// Cancellation and conversion serialize on the same server lock. If the response was
// lost, cancel before reading so a delayed conversion cannot commit after that read.
export async function recoverTransition(client: SupabaseClient, owner: string) {
  if (inFlight.has(owner)) {
    throw new Error(uncertain);
  }
  const ticket = localStorage.getItem(prefix + owner);
  if (!ticket) {
    return;
  }
  await cancelTicket(client, owner, ticket);
  return () => release(owner, ticket);
}

async function requestTicket(client: SupabaseClient, owner: string) {
  const begin = await client.rpc('diary_protection_ticket', { p_owner: owner, p_action: 'begin', p_ticket: null });
  if (begin.error || typeof begin.data !== 'string' || !begin.data) {
    if (begin.error?.message === 'Other diary sessions are active') {
      throw new Error('Выйдите из аккаунта на других устройствах и повторите попытку.');
    }
    throw new Error('Не удалось проверить другие входы. Защита пока не включена.');
  }
  return begin.data;
}

export async function commitProtectedSnapshot(
  client: SupabaseClient,
  scope: CloudOperationScope,
  revision: number,
  file: ProtectedDiary,
  recoveryCode: string,
  check: (data: unknown) => boolean,
  previousSalt?: string,
) {
  const owner = scope.userId;
  const eligible = () =>
    owner && (previousSalt ? linkMatchesSession(owner, previousSalt) && file.keys.salt !== previousSalt : !usesProtectedCloud(owner));
  if (!owner || !eligible()) {
    throw new Error('Проверьте аккаунт и статус дневника.');
  }
  scope.assertCurrent();
  assertNoTransition(owner);
  inFlight.add(owner);
  try {
    const ticket = await requestTicket(client, owner);
    scope.assertCurrent();
    const context = { purpose: 'cloud', owner, revision: revision + 1 } as const;
    const { payload, read, write } = await openDiarySession(file, { recoveryCode }, context);
    scope.assertCurrent();
    if (!check(payload)) {
      throw new Error('Записи изменились. Подготовьте защиту заново.');
    }
    if (localStorage.getItem(prefix + owner) || !eligible()) {
      throw new Error(uncertain);
    }
    localStorage.setItem(prefix + owner, ticket);
    await sendTransition(client, owner, ticket, revision, file, previousSalt);
    scope.assertCurrent();
    const { data, error } = await client
      .from('trajectory_snapshots')
      .select('payload,revision,updated_at')
      .eq('user_id', owner)
      .maybeSingle();
    scope.assertCurrent();
    if (error) {
      throw new Error(uncertain);
    }
    if (!isProtectedDiary(data?.payload)) {
      if (data?.payload?.format) {
        throw new Error(uncertain);
      }
      release(owner, ticket);
      throw new Error('Снимок не обновился. Проверьте другие входы и синхронизацию.');
    }
    if (previousSalt && Number(data.revision) === revision && data.payload.keys.salt === previousSalt) {
      release(owner, ticket);
      throw new Error('Смена не завершилась. Действуют прежний пароль и код.');
    }
    if (Number(data.revision) !== revision + 1) {
      throw new Error(uncertain);
    }
    const confirmed = await read(data.payload, revision + 1);
    scope.assertCurrent();
    if (!check(confirmed)) {
      throw new Error(uncertain);
    }
    await activateVerifiedCloud(owner, { read, write }, scope.assertCurrent);
    release(owner, ticket);
    return { revision: revision + 1, payload: confirmed, updatedAt: String(data.updated_at), userId: owner };
  } finally {
    inFlight.delete(owner);
  }
}

async function sendTransition(
  client: SupabaseClient,
  owner: string,
  ticket: string,
  revision: number,
  file: ProtectedDiary,
  previousSalt?: string,
) {
  try {
    const response = await client.rpc(previousSalt ? 'rotate_diary_snapshot' : 'protect_diary_snapshot', {
      ...(previousSalt ? { p_previous_salt: previousSalt } : {}),
      p_owner: owner,
      p_revision: revision,
      p_snapshot: file,
      p_ticket: ticket,
    });
    if (response.error || Number(response.data) !== revision + 1) {
      throw new Error(uncertain);
    }
  } catch {
    await cancelTicket(client, owner, ticket);
  }
}
