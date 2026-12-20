// @vitest-environment happy-dom
import { mount, flushPromises } from '@vue/test-utils';
import { ref } from 'vue';
import { expect, it, vi } from 'vitest';
import { provideRegularBackups } from '@/features/backup/useRegularBackups';
import { copyDiary } from '@/features/backup/regular';
import { loadCloudSnapshot } from '@/services/cloudSync';
import { readBackupPlan, saveBackupPlan, type BackupPlan } from '@/services/backupPlan';

vi.mock('@/services/backupPlan', () => ({
  readBackupPlan: vi.fn(),
  saveBackupPlan: vi.fn(),
  removeBackupPlan: vi.fn(),
  withBackupLock: (_owner: string, action: () => Promise<unknown>) => action(),
}));
vi.mock('@/services/cloudProtection', () => ({ linkMatchesSession: () => true }));
vi.mock('@/services/cloudSync', () => ({ loadCloudSnapshot: vi.fn() }));
vi.mock('@/services/notifications', () => ({ notifyInfo: vi.fn() }));
vi.mock('@/features/backup/regular', () => ({
  copyDiary: vi.fn(),
  nextBackup: (p: BackupPlan) => (p.verifiedAt ? Date.now() + 86400000 : 0),
  afterDays: vi.fn(),
}));

it('resumes a due linked backup after reconnect, rechecking cloud protection before writing', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const plan = { id: 'series', owner: 'test', linked: true, directory: {}, series: { writer: { salt: 'test' } } } as BackupPlan;
  vi.mocked(readBackupPlan).mockResolvedValue(plan);
  vi.mocked(loadCloudSnapshot).mockResolvedValue({ userId: 'test', revision: 4, payload: {}, updatedAt: new Date().toISOString() });
  vi.mocked(copyDiary).mockResolvedValue({ ...plan, verifiedAt: Date.now() });
  const store = {
    loaded: true,
    cloudSyncStatus: 'synced',
    createCloudOperationScope: () => ({ userId: 'test', assertCurrent: vi.fn() }),
    exportData: vi.fn(),
    $onAction: vi.fn(),
  } as unknown as Parameters<typeof provideRegularBackups>[0];
  const wrapper = mount({
    setup() {
      return provideRegularBackups(store, ref('test'), ref(true));
    },
    template: '<div/>',
  });
  try {
    await flushPromises();
    expect(wrapper.vm.waitingForNetwork).toBe(true);
    expect(wrapper.vm.error).toBe('');
    expect(loadCloudSnapshot).not.toHaveBeenCalled();
    expect(copyDiary).not.toHaveBeenCalled();
    online.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    window.dispatchEvent(new Event('online'));
    await flushPromises();
    expect(loadCloudSnapshot).toHaveBeenCalledTimes(1);
    expect(copyDiary).toHaveBeenCalledTimes(1);
    expect(vi.mocked(loadCloudSnapshot).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(copyDiary).mock.invocationCallOrder[0]);
    expect(saveBackupPlan).toHaveBeenCalledTimes(1);
    expect(wrapper.vm.waitingForNetwork).toBe(false);
  } finally {
    wrapper.unmount();
    online.mockRestore();
  }
});
