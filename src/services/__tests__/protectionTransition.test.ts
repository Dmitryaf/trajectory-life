// @vitest-environment happy-dom
import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, expect, it, vi } from 'vitest';
import { protectDiary } from '../diaryProtection';
import { assertNoTransition, commitProtectedSnapshot, recoverTransition } from '../protectionTransition';
import { lockCloud, usesProtectedCloud } from '../cloudProtection';

const owner = 'transition-owner';
const original = { version: 17, note: 'Читаю в автобусе' };
const scope = { userId: owner, assertCurrent: () => {} };
const ticket = 'temporary-ticket';
const prepare = () => protectDiary(original, 'длинный вымышленный пароль', { purpose: 'cloud', owner, revision: 8 });
const equals = (v: unknown) => JSON.stringify(v) === JSON.stringify(original);

afterEach(() => {
  localStorage.clear();
  lockCloud();
});
it('does not send an unprotected update during an uncertain conversion, even after restart', async () => {
  const { file, recoveryCode } = await prepare();
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({ data: ticket })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ error: true });
  const client = { rpc } as unknown as SupabaseClient;
  await expect(commitProtectedSnapshot(client, scope, 7, file, recoveryCode, equals)).rejects.toThrow('остановлена');
  expect(() => assertNoTransition(owner)).toThrow();
  expect(() => assertNoTransition('other')).not.toThrow();
  expect(JSON.stringify(localStorage)).not.toContain(original.note);
  expect(JSON.stringify(localStorage)).not.toContain(recoveryCode);
  vi.resetModules();
  const fresh = await import('../protectionTransition');
  expect(() => fresh.assertNoTransition(owner)).toThrow();
  rpc.mockResolvedValueOnce({ data: ticket });
  const finish = await fresh.recoverTransition(client, owner);
  expect(rpc).toHaveBeenLastCalledWith('diary_protection_ticket', { p_owner: owner, p_ticket: ticket, p_action: 'cancel' });
  expect(() => fresh.assertNoTransition(owner)).toThrow();
  finish?.();
  expect(() => fresh.assertNoTransition(owner)).not.toThrow();
});
it('stops before uploading a stale local copy or one belonging to a replaced login', async () => {
  const { file, recoveryCode } = await prepare();
  const rpc = vi.fn().mockResolvedValue({ data: ticket });
  const client = { rpc } as unknown as SupabaseClient;
  await expect(commitProtectedSnapshot(client, scope, 7, file, recoveryCode, () => false)).rejects.toThrow('изменились');
  const assertCurrent = vi
    .fn()
    .mockImplementationOnce(() => {})
    .mockImplementation(() => {
      throw new Error('смена владельца');
    });
  await expect(commitProtectedSnapshot(client, { userId: owner, assertCurrent }, 7, file, recoveryCode, equals)).rejects.toThrow(
    'смена владельца',
  );
  expect(rpc.mock.calls.every(([name]) => name === 'diary_protection_ticket')).toBe(true);
  expect(usesProtectedCloud(owner)).toBe(false);
  expect(() => assertNoTransition(owner)).not.toThrow();
});
it('never accepts a mismatched readback as a successful transition', async () => {
  const { file, recoveryCode } = await prepare();
  const rpc = vi.fn().mockResolvedValueOnce({ data: ticket }).mockResolvedValueOnce({ data: 8 });
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { revision: 9, payload: file } }),
  };
  const client = { rpc, from: () => query } as unknown as SupabaseClient;
  await expect(commitProtectedSnapshot(client, scope, 7, file, recoveryCode, equals)).rejects.toThrow('остановлена');
  expect(() => assertNoTransition(owner)).toThrow();
  expect(usesProtectedCloud(owner)).toBe(false);
  await expect(
    recoverTransition({ rpc: vi.fn().mockResolvedValue({ error: true }) } as unknown as SupabaseClient, owner),
  ).rejects.toThrow();
  expect(() => assertNoTransition(owner)).toThrow();
});
