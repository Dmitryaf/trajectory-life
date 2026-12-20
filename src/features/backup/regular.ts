import { protectNextBackup } from '@/services/diaryProtection';
import type { BackupPlan } from '@/services/backupPlan';
import { downloadJson } from '@/features/export/browser';
import { todayKey } from '@/services/dates';
import type { ExportPayload } from './snapshot';

type PickerWindow = Window & { showDirectoryPicker?: (options: { mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle> };
type PermissionHandle = FileSystemDirectoryHandle & { queryPermission: (options: { mode: 'readwrite' }) => Promise<PermissionState> };

export function canPickDirectory() {
  return Boolean(navigator.locks && (window as PickerWindow).showDirectoryPicker);
}

export function pickDirectory() {
  return (window as PickerWindow).showDirectoryPicker!({ mode: 'readwrite' });
}

export function afterDays(time: number, days: number) {
  const date = new Date(time);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

export function nextBackup(plan: BackupPlan) {
  if (plan.manualOnly && !plan.directory) {
    return 0;
  }
  const last = Math.max(plan.checkedAt ?? 0, plan.verifiedAt ?? 0, plan.downloadedAt ?? 0);
  return last ? afterDays(last, plan.interval) : 0;
}

async function fingerprint(value: string) {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

async function previousIntact(plan: BackupPlan) {
  if (!plan.directory || !plan.lastFile) {
    return false;
  }
  try {
    const handle = await plan.directory.getFileHandle(plan.lastFile.name);
    const file = await handle.getFile();
    const hash = await fingerprint(await file.text());
    return hash === plan.lastFile.hash;
  } catch {
    return false;
  }
}

async function writeVerified(folder: FileSystemDirectoryHandle, name: string, contents: string, guard: () => void) {
  const permission = await (folder as PermissionHandle).queryPermission({ mode: 'readwrite' });
  if (permission !== 'granted') {
    throw new DOMException('Permission required', 'NotAllowedError');
  }
  guard();
  // Names have a random suffix. Refuse even a coincidental match with an existing file.
  try {
    await folder.getFileHandle(name);
    throw new Error('Файл с таким именем уже есть.');
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'NotFoundError')) {
      throw error;
    }
  }
  guard();
  const file = await folder.getFileHandle(name, { create: true });
  guard();
  const stream = await file.createWritable();
  try {
    guard();
    await stream.write(contents);
    guard();
    await stream.close();
  } catch (error) {
    await stream.abort().catch(() => undefined);
    throw error;
  }
  const reopened = await file.getFile();
  const saved = await reopened.text();
  if (saved !== contents) {
    throw new Error('Не удалось проверить файл.');
  }
}

export async function copyDiary(plan: BackupPlan, payload: ExportPayload, force: boolean, guard: () => void): Promise<BackupPlan> {
  const digest = await fingerprint(JSON.stringify({ ...payload, exportedAt: undefined }));
  guard();
  if (!force && plan.digest === digest && plan.verifiedAt) {
    const intact = await previousIntact(plan);
    guard();
    if (intact) {
      return { ...plan, checkedAt: Date.now() };
    }
  }
  const file = await protectNextBackup(payload, plan.series.writer);
  const name = `trajectory-${todayKey()}-${crypto.randomUUID()}.json`;
  guard();
  if (!plan.directory) {
    downloadJson(file, name);
    return { ...plan, downloadedAt: Date.now(), later: undefined };
  }
  try {
    const contents = JSON.stringify(file);
    const hash = await fingerprint(contents);
    await writeVerified(plan.directory, name, contents, guard);
    guard();
    const now = Date.now();
    return { ...plan, verifiedAt: now, checkedAt: now, digest, lastFile: { name, hash }, failure: undefined, later: undefined };
  } catch (error) {
    guard();
    const reason = error instanceof DOMException ? error.name : '';
    if (reason === 'NotAllowedError' || reason === 'SecurityError') {
      return { ...plan, failure: 'permission' };
    }
    if (reason === 'QuotaExceededError') {
      return { ...plan, failure: 'space' };
    }
    return { ...plan, failure: 'write' };
  }
}
