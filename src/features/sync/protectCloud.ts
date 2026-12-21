import type { useAppStore } from '@/stores/app';
import { getCloudSyncMeta, getSupabaseClient, getVerifiedCloudSession, loadCloudSnapshot, markCloudSyncSynced } from '@/services/cloudSync';
import { verifyCurrentSecret } from '@/services/cloudProtection';
import { protectDiary, unlockDiary, prepareDiaryRotation, type UnlockSecret } from '@/services/diaryProtection';
import { commitProtectedSnapshot } from '@/services/protectionTransition';
import { hasUnsavedSyncEditors } from './editing';
import { hasLocalUserData, samePayloadData } from './startup';
import { normalizeSnapshot } from '../backup/snapshot';
import { serializeLocalData } from './localData';
import { saveCloudSyncBase } from './base';
import { announceCloudSnapshotApplied } from './events';
import type { CloudOperationScope } from '@/services/cloudOperation';

type Store = ReturnType<typeof useAppStore>;

// IndexedDB returns rows in key order. The journal orders results and events by
// date. Compare normalized records by their identity, preserving order inside each record.
function comparable(input: unknown) {
  const data = normalizeSnapshot(input);
  data.dailyEntries.sort((a, b) => a.date.localeCompare(b.date));
  data.results.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  data.lifeEvents?.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  data.weeklyReviews.sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  data.monthlyReviews?.sort((a, b) => a.monthStart.localeCompare(b.monthStart));
  return data;
}

function assertReady(store: Store, owner: string, revision: number) {
  const meta = getCloudSyncMeta(owner);
  if (
    !navigator.onLine ||
    store.cloudSyncStatus !== 'synced' ||
    meta.pending ||
    meta.conflict ||
    meta.lastCloudRevision !== revision ||
    hasUnsavedSyncEditors() ||
    store.dailyEntryDrafts.length ||
    store.editorDrafts.length
  ) {
    throw new Error('Сначала сохраните черновики и дождитесь синхронизации на всех устройствах.');
  }
}

async function deviceSnapshot(store: Store, scope: CloudOperationScope) {
  await store.assertTransferTarget(scope);
  const source = await store.transferSource(scope);
  return comparable(source);
}

// The confirmation may stay open for minutes. Recheck the account, version and every
// collection when submitting, not just when generating the recovery code.
export async function prepareProtection(store: Store, password: string, transfer = false, previous?: UnlockSecret) {
  const scope = store.createCloudOperationScope();
  const owner = scope.userId;
  if (!owner) {
    throw new Error('Сначала войдите в аккаунт.');
  }
  const previousSalt = previous ? await verifyCurrentSecret(owner, previous) : undefined;
  scope.assertCurrent();
  const revision = getCloudSyncMeta(owner).lastCloudRevision;
  assertReady(store, owner, revision);
  const remote = await loadCloudSnapshot(scope);
  scope.assertCurrent();
  if (transfer && (remote || revision || hasLocalUserData(store))) {
    throw new Error('В аккаунте уже есть данные. Дневники останутся отдельными.');
  }
  if (
    remote
      ? remote.revision !== revision || !samePayloadData(comparable(store.exportData()), comparable(remote.payload))
      : revision !== 0 || hasLocalUserData(store)
  ) {
    throw new Error('На другом устройстве есть изменения. Обновите страницу и проверьте версии.');
  }
  const baseline = store.exportData();
  const snapshot = transfer ? await deviceSnapshot(store, scope) : baseline;
  const context = { purpose: 'cloud', owner, revision: revision + 1 } as const;
  const protectedCopy = previousSalt
    ? await prepareDiaryRotation(snapshot, password, context)
    : await protectDiary(snapshot, password, context);
  const { file, recoveryCode } = protectedCopy;
  if (!samePayloadData(snapshot, await unlockDiary(file, { password }, context))) {
    throw new Error('Не удалось проверить копию.');
  }
  scope.assertCurrent();

  const freshBackup = 'freshBackup' in protectedCopy ? protectedCopy.freshBackup : undefined;
  scope.assertCurrent();
  const confirm = async (code: string) => {
    if (code.trim() !== recoveryCode) {
      throw new Error('Символы не совпадают. Проверьте последние 4 символа кода.');
    }
    return serializeLocalData(store, scope.assertCurrent, async () => {
      assertReady(store, owner, revision);
      const session = await getVerifiedCloudSession();
      scope.assertCurrent();
      if (session?.user.id !== owner) {
        throw new Error('Аккаунт изменился. Откройте настройки заново.');
      }
      assertReady(store, owner, revision);
      if (transfer) {
        const latest = await deviceSnapshot(store, scope);
        if (!samePayloadData(snapshot, latest)) {
          throw new Error('Дневник на устройстве изменился. Отмените перенос и начните заново.');
        }
      }
      const current = (data: unknown) => samePayloadData(data, snapshot) && samePayloadData(baseline, store.exportData());
      try {
        const saved = await commitProtectedSnapshot(getSupabaseClient(), scope, revision, file, code.trim(), current, previousSalt);
        scope.assertCurrent();
        if (transfer) {
          await store.importLocalData(saved.payload, { requireEmpty: true }, scope);
          scope.assertCurrent();
          if (!samePayloadData(comparable(store.exportData()), snapshot)) {
            throw new Error('Проверьте записи в аккаунте. Дневник на устройстве остался без изменений.');
          }
          announceCloudSnapshotApplied();
        }
        await saveCloudSyncBase(owner, saved.revision, saved.payload);
        scope.assertCurrent();
        markCloudSyncSynced(owner, saved.updatedAt, saved.revision);
        store.setCloudSyncState('synced', 'Шифрование включено. Копия в облаке проверена.', { updatedAt: saved.updatedAt });
      } catch (error) {
        scope.assertCurrent();
        store.setCloudSyncState('pending', 'Проверьте синхронизацию перед следующей попыткой.');
        throw error;
      }
    });
  };
  return {
    recoveryCode,
    freshBackup,
    confirm,
    days: snapshot.dailyEntries.length,
    results: snapshot.results.length,
    events: snapshot.lifeEvents?.length ?? 0,
  };
}
