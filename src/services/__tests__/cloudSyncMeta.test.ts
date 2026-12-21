// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearCloudSyncMeta, getCloudSyncMeta, saveCloudSyncMeta } from '../cloudSync';

afterEach(() => vi.restoreAllMocks());

describe('cloud sync metadata', () => {
  it('prefers the last v17 revision until this profile writes v18 metadata', () => {
    const user = 'owner-before-favorites';
    const key = 'trajectory:cloud-sync:v17:' + user;
    localStorage.setItem(key, JSON.stringify({ lastCloudRevision: 8, pending: true }));
    expect(getCloudSyncMeta(user)).toMatchObject({ lastCloudRevision: 8, pending: true });
    saveCloudSyncMeta(user, { lastCloudRevision: 9, pending: false });
    expect(getCloudSyncMeta(user).lastCloudRevision).toBe(9);
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ lastCloudRevision: 8 });
    clearCloudSyncMeta(user);
    expect(localStorage.getItem(key)).toBeNull();
  });
  it('inherits the legacy revision without publishing a new revision to older tabs', () => {
    const key = 'trajectory:cloud-sync:owner-with-old-tab';
    const user = 'owner-with-old-tab';
    localStorage.setItem(key, JSON.stringify({ lastCloudRevision: 4, pending: true }));
    expect(getCloudSyncMeta(user)).toMatchObject({ lastCloudRevision: 4, pending: true });
    saveCloudSyncMeta(user, { lastCloudRevision: 5, pending: false });
    expect(getCloudSyncMeta(user)).toMatchObject({ lastCloudRevision: 5, pending: false });
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ lastCloudRevision: 4, pending: true });
    clearCloudSyncMeta(user);
    expect(getCloudSyncMeta(user).lastCloudRevision).toBe(0);
  });

  it('does not turn an unavailable localStorage marker into a failed cloud write', () => {
    const storage = {
      setItem: vi.fn(() => {
        throw new DOMException('Storage unavailable', 'QuotaExceededError');
      }),
    };
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(() => saveCloudSyncMeta('user-1', { conflict: true, lastCloudRevision: 3 }, storage)).not.toThrow();
    expect(storage.setItem).toHaveBeenCalledOnce();
    expect(warning).toHaveBeenCalledWith('Не удалось сохранить состояние облачной синхронизации');
  });
});
