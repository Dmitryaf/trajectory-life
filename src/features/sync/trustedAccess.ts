import { getSupabaseClient, getVerifiedCloudSession } from '@/services/cloudSync';
import { recoverLocalCode, registerLocalDevice, trustedGeneration } from '@/services/deviceTrust';
import { linkMatchesSession, verifyCurrentSecret, activateVerifiedCloud } from '@/services/cloudProtection';
import { isProtectedDiary, openDiarySession } from '@/services/diaryProtection';

export async function enroll(owner: string, code: string, signal: AbortSignal) {
  const generation = await verifyCurrentSecret(owner, { recoveryCode: code });
  await registerLocalDevice(owner, generation, code.trim(), signal, () => {
    signal.throwIfAborted();
    if (!linkMatchesSession(owner, generation)) {
      throw new Error('Защита дневника изменилась.');
    }
  });
}
export async function confirmDevice(owner: string, signal: AbortSignal, unlock = false) {
  const { code, generation } = await recoverLocalCode(owner, signal);
  const session = await getVerifiedCloudSession();
  if (!session || session.user.id !== owner) {
    throw new Error('Войдите заново.');
  }
  const { data, error } = await getSupabaseClient()
    .from('trajectory_snapshots')
    .select('payload,revision')
    .eq('user_id', owner)
    .maybeSingle();
  if (error || !isProtectedDiary(data?.payload) || data.payload.keys.salt !== generation) {
    throw new Error('Не удалось подтвердить действующую защиту.');
  }
  const current = await openDiarySession(
    data.payload,
    { recoveryCode: code },
    { purpose: 'cloud', owner, revision: Number(data.revision) },
  );
  const guard = () => {
    signal.throwIfAborted();
    if (trustedGeneration(owner) !== generation) {
      throw new Error('Доступ отозван.');
    }
  };
  guard();
  if (unlock) {
    await activateVerifiedCloud(owner, { read: current.read, write: current.write }, guard);
  }
  return { recoveryCode: code };
}
