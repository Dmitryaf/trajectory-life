import { db } from '@/db';
import { readCloudPayload, usesProtectedCloud, writeCloudPayload } from '@/services/cloudProtection';
import { isProtectedDiary } from '@/services/diaryProtection';
import { BACKUP_VERSION } from '@/model/dataVersions';
import { normalizeSnapshot, type ExportPayload } from '../backup/snapshot';

export async function loadCloudSyncBase(userId: string): Promise<{ revision: number; snapshot: ExportPayload } | null> {
  const value =
    (await db.cloudSyncBases.get(baseKey(userId))) ??
    (await db.cloudSyncBases.get(`v17:${userId}`)) ??
    (await db.cloudSyncBases.get(`v16:${userId}`)) ??
    (await db.cloudSyncBases.get(`v15:${userId}`)) ??
    (await db.cloudSyncBases.get(userId));
  if (!value) {
    return null;
  }
  if (usesProtectedCloud(userId) || isProtectedDiary(value.snapshot)) {
    // A previous plaintext base is not a trusted merge point after transition.
    // Never delete an encrypted base on a failed or cancelled unlock.
    if (!isProtectedDiary(value.snapshot)) {
      return null;
    }
    const snapshot = await readCloudPayload(userId, value.revision, value.snapshot);
    return { revision: value.revision, snapshot: normalizeSnapshot(snapshot) };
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
  const protectedSnapshot = await writeCloudPayload(userId, revision, normalized);
  await db.cloudSyncBases.put({ userId: baseKey(userId), revision, snapshot: protectedSnapshot });
}

export async function clearCloudSyncBases() {
  await db.cloudSyncBases.clear();
}

function baseKey(userId: string) {
  return `v${BACKUP_VERSION}:${userId}`;
}
