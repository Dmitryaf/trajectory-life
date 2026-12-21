import Dexie, { type Table } from 'dexie';
import type { BackupSeries } from './diaryProtection';

export type BackupInterval = 7 | 14;
export interface BackupPlan {
  owner: string;
  id: string;
  series: BackupSeries;
  linked?: boolean;
  interval: BackupInterval;
  manualOnly?: boolean;
  directory?: FileSystemDirectoryHandle;
  verifiedAt?: number;
  downloadedAt?: number;
  checkedAt?: number;
  digest?: string;
  lastFile?: { name: string; hash: string };
  failure?: 'permission' | 'space' | 'write';
  codeCheckedAt: number;
  remindCode: boolean;
  later?: number;
}

// Device capabilities and encrypt-only keys must never enter a cloud snapshot,
// a JSON export, telemetry, or an account's synced settings.
let table: Table<BackupPlan, string> | undefined;
function plans() {
  if (!table) {
    const db = new Dexie('trajectory-device-backups');
    db.version(1).stores({ plans: 'owner' });
    table = db.table<BackupPlan, string>('plans');
  }
  return table;
}

export function readBackupPlan(owner: string) {
  return plans().get(owner);
}

export async function withBackupLock<T>(owner: string, operation: () => Promise<T>) {
  if (!navigator.locks) {
    return operation();
  }
  return navigator.locks.request('trajectory-backup:' + owner, operation);
}

export async function saveBackupPlan(plan: BackupPlan, expectedId?: string) {
  const target = plans();
  return target.db.transaction('rw', target, async () => {
    if ((await target.get(plan.owner))?.id !== expectedId) {
      throw new Error('Настройки копий изменились в другой вкладке.');
    }
    await target.put(plan);
  });
}

export function removeBackupPlan(owner: string, expectedId?: string) {
  return withBackupLock(owner, async () => {
    const target = plans();
    await target.db.transaction('rw', target, async () => {
      const current = await target.get(owner);
      if (expectedId && current?.id !== expectedId) {
        throw new Error('Проверьте настройки в другой вкладке.');
      }
      await target.delete(owner);
    });
  });
}
