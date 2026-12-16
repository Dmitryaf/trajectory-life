// @vitest-environment happy-dom
import { beforeEach, afterEach, vi, it, expect } from 'vitest';
import { protectDiary, unlockDiary } from '../diaryProtection';
import { cloudLocked, unlockCloud, lockCloud, usesProtectedCloud } from '../cloudProtection';

const owner = 'synthetic';
const password = 'записи только для теста';
const context = { purpose: 'cloud', owner, revision: 1 } as const;
const source = { note: 'Вышел на пробежку', weeklyReviews: [] };
const backend = vi.hoisted(() => ({ from: vi.fn(), auth: { getSession: vi.fn(), getUser: vi.fn() } }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => backend }));
beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://synthetic.test');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'synthetic');
  backend.auth.getSession.mockResolvedValue({ data: { session: { user: { id: owner } } }, error: null });
  backend.auth.getUser.mockResolvedValue({ error: null });
});
afterEach(() => {
  lockCloud();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  localStorage.clear();
});
it('keeps the transport encrypted across unlock, conflict, logout and offline recovery', async () => {
  const cloud = await import('../cloudSync');
  const { file, recoveryCode } = await protectDiary(source, password, context);
  let row = { payload: file, revision: 1, updated_at: '2026-12-16T00:00:00Z' };
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockImplementation(async () => ({ data: row })),
  };
  backend.from.mockReturnValue(query);
  await expect(cloud.loadCloudSnapshot()).rejects.toThrow('разблокировки');
  expect(cloudLocked(owner)).toBe(true);
  await expect(unlockCloud(owner, { password: 'сменённый пароль аккаунта' })).rejects.toThrow();
  await expect(cloud.saveCloudSnapshot(source, 1)).rejects.toThrow();
  expect(query.update).not.toHaveBeenCalled();
  await unlockCloud(owner, { password });
  expect(cloudLocked(owner)).toBe(false);
  expect((await cloud.loadCloudSnapshot())?.payload).toEqual(source);
  const updated = { ...source, note: 'Прогулка после работы' };
  query.maybeSingle.mockResolvedValueOnce({ data: null });
  await expect(cloud.saveCloudSnapshot(updated, 1)).rejects.toBeInstanceOf(cloud.CloudRevisionConflictError);
  expect(cloud.getCloudSyncMeta(owner).lastCloudRevision).toEqual(0);
  query.update.mockImplementation((next) => {
    row = next;
    return query;
  });
  expect((await cloud.saveCloudSnapshot(updated, 1)).payload).toEqual(updated);
  expect(row.revision).toBe(2);
  expect(query.eq).toHaveBeenCalledWith('revision', 1);
  expect(await unlockDiary(row.payload, { recoveryCode }, { ...context, revision: 2 })).toEqual(updated);
  for (const secret of [source.note, updated.note, password, recoveryCode]) {
    expect(JSON.stringify(query.update.mock.calls)).not.toContain(secret);
    expect(JSON.stringify(localStorage)).not.toContain(secret);
  }
  lockCloud();
  expect(cloudLocked(owner)).toBe(true);
  await expect(cloud.saveCloudSnapshot(updated, 2)).rejects.toThrow();
  expect(query.update).toHaveBeenCalledTimes(2);
  await unlockCloud(owner, { recoveryCode });
  expect((await cloud.loadCloudSnapshot())?.payload).toEqual(updated);
  expect(usesProtectedCloud('another')).toBe(false);
  row.revision++;
  await expect(cloud.loadCloudSnapshot()).rejects.toThrow();
  query.maybeSingle.mockResolvedValueOnce({ data: { ...row, payload: source } });
  await expect(cloud.loadCloudSnapshot()).rejects.toThrow('защищённый');
  query.maybeSingle.mockResolvedValueOnce({ data: null });
  await expect(cloud.loadCloudSnapshot()).rejects.toThrow('недоступен');
});
