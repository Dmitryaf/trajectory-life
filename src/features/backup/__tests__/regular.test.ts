import { describe, it, expect, vi } from 'vitest';
import { copyDiary, nextBackup } from '../regular';
import { prepareBackupSeries } from '@/services/diaryProtection';
import type { BackupPlan } from '@/services/backupPlan';
import type { ExportPayload } from '../snapshot';

const diary = { version: 17, dailyEntries: [{ importantFact: 'Вымышленная прогулка' }] } as unknown as ExportPayload;
async function fixture() {
  const { series } = await prepareBackupSeries('Код для тестовых файлов');
  const files = new Map<string, string>();
  const write = vi.fn(async (value: string) => {
    saved = value;
  });
  let saved = '';
  const getFileHandle = vi.fn(async (name: string, options?: { create?: boolean }) => {
    if (!options?.create && !files.has(name)) {
      throw new DOMException('missing', 'NotFoundError');
    }
    return {
      createWritable: async () => ({ write, close: async () => files.set(name, saved), abort: async () => {} }),
      getFile: async () => ({ text: async () => files.get(name) }),
    };
  });
  const permission = vi.fn(async () => 'granted');
  const directory = { getFileHandle, queryPermission: permission } as unknown as FileSystemDirectoryHandle;
  const plan: BackupPlan = { owner: 'test', id: 'series', series, interval: 7, directory, codeCheckedAt: Date.now(), remindCode: true };
  return { plan, files, write, permission };
}

describe('regular backup files', () => {
  it('only skips an unchanged diary if the last file still matches', async () => {
    const { plan, files, write } = await fixture();
    const first = await copyDiary(plan, diary, true, vi.fn());
    expect(first.verifiedAt).toBeTruthy();
    expect(nextBackup(first)).toBeGreaterThan(first.verifiedAt!);
    const same = await copyDiary(first, { ...diary, exportedAt: 'tomorrow' }, false, vi.fn());
    expect(write).toHaveBeenCalledTimes(1);
    files.set(first.lastFile!.name, 'повреждено');
    const repaired = await copyDiary(same, diary, false, vi.fn());
    expect(repaired.lastFile!.name).not.toBe(first.lastFile!.name);
    expect(files.get(first.lastFile!.name)).toBe('повреждено');
    expect(write).toHaveBeenCalledTimes(2);
  });
  it('reports revoked access, failed writes and mismatched readback without advancing verification', async () => {
    const { plan, files, write, permission } = await fixture();
    const first = await copyDiary(plan, diary, true, vi.fn());
    const previous = files.get(first.lastFile!.name);
    permission.mockResolvedValueOnce('denied');
    expect((await copyDiary(first, diary, true, vi.fn())).failure).toBe('permission');
    write.mockRejectedValueOnce(new DOMException('full', 'QuotaExceededError'));
    expect((await copyDiary(first, diary, true, vi.fn())).failure).toBe('space');
    write.mockResolvedValueOnce(undefined);
    const failed = await copyDiary(first, diary, true, vi.fn());
    expect(failed.failure).toBe('write');
    expect(failed.verifiedAt).toBe(first.verifiedAt);
    expect(files.get(first.lastFile!.name)).toBe(previous);
  });
  it('stops if the active account changes while writing', async () => {
    const { plan, files, write } = await fixture();
    let active = true;
    write.mockImplementationOnce(async () => {
      active = false;
    });
    await expect(
      copyDiary(plan, diary, true, () => {
        if (!active) {
          throw new Error('owner');
        }
      }),
    ).rejects.toThrow('owner');
    expect(files.size).toBe(0);
  });
});
