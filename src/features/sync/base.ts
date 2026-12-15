import { db } from '@/db';
import { BACKUP_VERSION } from '@/model/dataVersions';
import { normalizeSnapshot, type ExportPayload } from '../backup/snapshot';

export async function loadCloudSyncBase(userId: string): Promise<{ revision: number; snapshot: ExportPayload } | null> {
  const value =
    (await db.cloudSyncBases.get(baseKey(userId))) ??
    (await db.cloudSyncBases.get(`v15:${userId}`)) ??
    (await db.cloudSyncBases.get(userId));
  if (!value) {
    return null;
  }
  try {
    return { revision: value.revision, snapshot: normalizeSnapshot(value.snapshot) };
  } catch {
    await db.cloudSyncBases.delete(value.userId);
    return null;
  }
}

export async function saveCloudSyncBase(userId: string, revision: number, snapshot: unknown) {
  const normalized = normalizeSnapshot(snapshot);
  await db.cloudSyncBases.put({ userId: baseKey(userId), revision, snapshot: normalized });
}

export async function clearCloudSyncBases() {
  await db.cloudSyncBases.clear();
}

function baseKey(userId: string) {
  return `v${BACKUP_VERSION}:${userId}`;
}
