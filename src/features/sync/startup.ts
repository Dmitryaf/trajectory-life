import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import type { useAppStore } from '@/stores/app';
import { defaultSettings } from '@/types';
import { normalizeSnapshot, type ExportPayload } from '../backup/snapshot';
import {
  CloudReadUnavailableError,
  getCloudSyncMeta,
  loadCloudSnapshot,
  markCloudSyncConflict,
  markCloudSyncSynced,
  type CloudSnapshot,
  type CloudSyncMeta,
} from '@/services/cloudSync';
import { applyCloudSnapshot, formatCloudUpdatedAt } from './snapshot';
import { loadCloudSyncBase } from './base';
import { CloudOperationCancelledError, type CloudOperationScope } from '@/services/cloudOperation';
import { hasUnsavedSyncEditors } from './editing';

type AppStore = ReturnType<typeof useAppStore>;

type StartupSyncServices = {
  loadSnapshot: (scope?: CloudOperationScope) => Promise<CloudSnapshot | null>;
  loadBase: (userId: string) => Promise<{ revision: number; snapshot: ExportPayload } | null>;
  getMeta: (userId: string) => CloudSyncMeta;
  markConflict: (userId: string, cloudUpdatedAt: string, cloudRevision?: number) => unknown;
  markSynced: (userId: string, cloudUpdatedAt: string, cloudRevision?: number) => unknown;
};

const defaultServices: StartupSyncServices = {
  loadSnapshot: loadCloudSnapshot,
  loadBase: loadCloudSyncBase,
  getMeta: getCloudSyncMeta,
  markConflict: markCloudSyncConflict,
  markSynced: markCloudSyncSynced,
};

const localOwnerKey = 'trajectory:local-owner-id';

export async function reconcileCloudSnapshotOnStartup(
  store: AppStore,
  userId: string | null | undefined,
  services: StartupSyncServices = defaultServices,
) {
  return reconcileCloudSnapshot(store, userId, services, 'startup');
}

export async function reconcileCloudSnapshotAfterResume(
  store: AppStore,
  userId: string | null | undefined,
  services: StartupSyncServices = defaultServices,
) {
  await reconcileCloudSnapshot(store, userId, services, 'resume');
}

async function reconcileCloudSnapshot(
  store: AppStore,
  userId: string | null | undefined,
  services: StartupSyncServices,
  phase: 'startup' | 'resume',
) {
  if (!userId) {
    return;
  }

  let meta: CloudSyncMeta | null = null;
  const scope = store.createCloudOperationScope();
  try {
    if (scope.userId !== userId) {
      return;
    }
    const revisionAtStart = services.getMeta(userId).lastCloudRevision;
    let snapshot: CloudSnapshot | null;
    try {
      snapshot = await loadStartupSnapshot(services, scope);
    } catch (error) {
      scope.assertCurrent();
      meta = services.getMeta(userId);
      if (
        phase === 'resume' &&
        (reconciliationDeferred(store) || meta.lastCloudRevision !== revisionAtStart || store.cloudSyncStatus === 'error')
      ) {
        return;
      }
      if (canRetryInitialRead(phase, store, meta, error)) {
        store.setCloudSyncState('idle', 'Повторяю проверку облака…');
        return 'retry' as const;
      }
      throw error;
    }
    scope.assertCurrent();
    if (reconciliationDeferred(store)) {
      return;
    }
    meta = services.getMeta(userId);

    // A save can finish between the start of this read and its response, even in another tab.
    if (meta.lastCloudRevision !== revisionAtStart || (snapshot && (snapshot.revision ?? 1) < meta.lastCloudRevision)) {
      return;
    }
    if (!snapshot) {
      await reconcileEmptyCloud(store, meta);
      return;
    }

    await reconcileLoadedSnapshot(store, userId, services, scope, meta, snapshot);
  } catch (error) {
    reportReconciliationFailure(store, scope, meta, error);
  }
}

async function reconcileLoadedSnapshot(
  store: AppStore,
  userId: string,
  services: StartupSyncServices,
  scope: CloudOperationScope,
  meta: CloudSyncMeta,
  snapshot: CloudSnapshot,
) {
  if (sameSnapshotData(store, snapshot)) {
    await store.saveSyncBase(scope, snapshot, snapshot.revision ?? 1);
    scope.assertCurrent();
    if (
      reconciliationDeferred(store) ||
      services.getMeta(userId).lastCloudRevision !== meta.lastCloudRevision ||
      !sameSnapshotData(store, snapshot)
    ) {
      return;
    }
    services.markSynced(userId, snapshot.updatedAt, snapshot.revision ?? 1);
    store.setCloudSyncState('synced', `Облако синхронизировано: ${formatCloudUpdatedAt(snapshot.updatedAt)}`, {
      updatedAt: snapshot.updatedAt,
    });
    return;
  }

  if (meta.conflict) {
    store.holdCloudConflict(snapshot);
    return;
  }

  if (meta.pending) {
    await store.syncCloudSnapshot({ force: true });
    return;
  }

  if (!hasLocalUserData(store)) {
    await applyCloudSnapshot(store, userId, snapshot, 'Загружена более свежая облачная копия', {
      markSynced: services.markSynced,
      scope,
    });
    return;
  }

  const base = await services.loadBase(userId);
  scope.assertCurrent();
  if (
    reconciliationDeferred(store) ||
    services.getMeta(userId).lastCloudRevision !== meta.lastCloudRevision ||
    (base && base.revision > (snapshot.revision ?? 1))
  ) {
    return;
  }
  if (!base) {
    services.markConflict(userId, snapshot.updatedAt, snapshot.revision ?? 1);
    store.holdCloudConflict(snapshot);
    return;
  }

  if (!samePayloadData(store.exportData(), base.snapshot)) {
    await store.syncCloudSnapshot({ force: true });
    return;
  }

  await applyCloudSnapshot(store, userId, snapshot, 'Загружена более свежая облачная копия', {
    markSynced: services.markSynced,
    scope,
  });
}

async function reconcileEmptyCloud(store: AppStore, meta: CloudSyncMeta) {
  if (hasLocalUserData(store) || meta.pending) {
    await store.syncCloudSnapshot({ force: true });
  } else {
    store.setCloudSyncState('synced', 'Облако пока пустое');
  }
}

function canRetryInitialRead(phase: 'startup' | 'resume', store: AppStore, meta: CloudSyncMeta, error: unknown) {
  return (
    phase === 'startup' &&
    !meta.pending &&
    !meta.conflict &&
    !store.cloudConflictSnapshot &&
    store.cloudSyncStatus !== 'syncing' &&
    store.cloudSyncStatus !== 'error' &&
    (typeof navigator === 'undefined' || navigator.onLine !== false) &&
    (error instanceof CloudReadUnavailableError || error instanceof TypeError || isAuthRetryableFetchError(error))
  );
}

async function loadStartupSnapshot(services: StartupSyncServices, scope: CloudOperationScope) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Нет соединения с сетью');
  }
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      services.loadSnapshot(scope),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new CloudReadUnavailableError('Не удалось проверить облако за 5 секунд')), 5_000);
      }),
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
}

function reconciliationDeferred(store: AppStore) {
  return hasUnsavedSyncEditors() || store.cloudSyncStatus === 'syncing';
}

function reportReconciliationFailure(store: AppStore, scope: CloudOperationScope, meta: CloudSyncMeta | null, error: unknown) {
  if (error instanceof CloudOperationCancelledError) {
    return;
  }
  try {
    scope.assertCurrent();
  } catch {
    return;
  }
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    console.warn('Не удалось загрузить облачную копию');
  }
  const conflict = Boolean(meta?.conflict);
  store.setCloudSyncState(
    conflict ? 'conflict' : 'pending',
    conflict
      ? 'Автозапись остановлена: для выбора между версиями нужно снова проверить облако.'
      : 'Локальные данные доступны. Облако пока не проверено.',
    { error: error instanceof Error ? error.message : 'Не удалось проверить облако' },
  );
}

export function sameSnapshotData(store: AppStore, snapshot: CloudSnapshot) {
  return samePayloadData(store.exportData(), snapshot.payload);
}

export function samePayloadData(leftInput: unknown, rightInput: unknown) {
  try {
    return JSON.stringify(snapshotData(leftInput)) === JSON.stringify(snapshotData(rightInput));
  } catch {
    return false;
  }
}

function snapshotData(input: unknown) {
  const { version, exportedAt, ...data } = normalizeSnapshot(input);
  return data;
}

export async function prepareLocalCacheOwner(
  store: AppStore,
  userId: string | null | undefined,
  storage: Pick<Storage, 'getItem' | 'setItem'> = window.localStorage,
) {
  if (!userId) {
    return;
  }

  const localOwnerId = storage.getItem(localOwnerKey);
  if (localOwnerId && localOwnerId !== userId) {
    await store.clearAll({ syncCloud: false });
  }
  storage.setItem(localOwnerKey, userId);
}

export function hasLocalUserData(store: AppStore): boolean {
  return Boolean(
    store.dailyEntries.length ||
    store.results.length ||
    store.lifeEvents.length ||
    store.courses?.length ||
    store.selfReminders.length ||
    store.weeklyReviews.length ||
    store.monthlyReviews.length ||
    JSON.stringify(store.settings) !== JSON.stringify(defaultSettings),
  );
}
