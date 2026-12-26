import { beforeAll, describe, expect, it } from 'vitest';
import { prepareDiaryRotation, preparePasswordChange, unlockDiary, type ProtectedDiary } from '@/services/diaryProtection';

// Two independent local fakes. Auth exposes a verified generation, never a diary
// password. The storage boundary persists only sealed snapshots and operation IDs.
const context = { purpose: 'cloud', owner: 'fixture-owner', revision: 7 } as const;
const nextContext = { ...context, revision: 8 };
const previous = 'тестовый пароль до смены';
const next = 'новый тестовый пароль';
const data = { records: [{ text: 'Тестовая прогулка', value: null }, { text: '' }, {}] };
let original: Awaited<ReturnType<typeof prepareDiaryRotation>>;
let candidate: ProtectedDiary;

type Transition = { id: string; owner: string; revision: number; file: ProtectedDiary };
type Storage = {
  owner: string;
  revision: number;
  active: ProtectedDiary;
  pending?: Transition;
  completed?: string;
};
type VerifiedAuth = { owner: string; generation: string };
const changeId = 'synthetic-change';

function stage(store: Storage, change: Transition) {
  if (store.owner !== change.owner || store.revision !== change.revision || store.pending) {
    throw new Error('conflict');
  }
  store.pending = change;
}

function reconcile(store: Storage, auth: VerifiedAuth, id: string) {
  if (auth.owner !== store.owner || auth.generation !== id) {
    throw new Error('unconfirmed');
  }
  if (store.completed === id) {
    return;
  }
  const pending = store.pending;
  if (!pending || pending.owner !== store.owner || pending.id !== id || pending.revision !== store.revision) {
    throw new Error('conflict');
  }
  // One compare-and-swap on the snapshot side after Auth confirms the change.
  store.active = pending.file;
  store.revision++;
  store.completed = id;
  delete store.pending;
}

describe('isolated rehearsal of the password transition', () => {
  beforeAll(async () => {
    original = await prepareDiaryRotation(data, previous, context);
    candidate = await preparePasswordChange(original.file, context, previous, next);
  });
  const storage = (): Storage => ({ owner: context.owner, revision: context.revision, active: original.file });
  const change = (): Transition => ({ ...context, id: changeId, file: candidate });
  const confirmed = { owner: context.owner, generation: changeId };
  it.each(['before-stage', 'after-stage', 'after-auth', 'after-commit'])('recovers after losing the response %s', async (cut) => {
    const store = storage();
    let auth = { ...confirmed, generation: 'previous' };
    if (cut !== 'before-stage') {
      stage(store, change());
    }
    if (cut === 'after-auth' || cut === 'after-commit') {
      auth = confirmed;
    }
    if (cut === 'after-commit') {
      reconcile(store, auth, changeId);
    }

    const disk = JSON.stringify(store);
    for (const secret of [previous, next, original.recoveryCode, 'Тестовая прогулка']) {
      expect(disk).not.toContain(secret);
    }
    const restored: Storage = JSON.parse(disk);
    if (auth.generation !== changeId) {
      expect(() => reconcile(restored, auth, changeId)).toThrow('unconfirmed');
      await expect(unlockDiary(restored.active, { password: previous }, context)).resolves.toEqual(data);
      if (!restored.pending) {
        stage(restored, change());
      }
      auth = confirmed;
    }
    reconcile(restored, auth, changeId);
    reconcile(restored, auth, changeId);
    expect(restored.revision).toBe(8);
    expect(restored.pending).toBeUndefined();
    await expect(unlockDiary(restored.active, { password: next }, nextContext)).resolves.toEqual(data);
    await expect(unlockDiary(restored.active, { recoveryCode: original.recoveryCode }, nextContext)).resolves.toEqual(data);
  });
  it('keeps the previous file usable, invalidates the old password on the new snapshot and rotates lost codes separately', async () => {
    const backup = { purpose: 'backup' } as const;
    await expect(unlockDiary(original.freshBackup, { password: previous }, backup)).resolves.toEqual(data);
    await expect(unlockDiary(original.freshBackup, { password: next }, backup)).rejects.toThrow();
    await expect(unlockDiary(candidate, { password: previous }, nextContext)).rejects.toThrow();
    const reset = await prepareDiaryRotation(await unlockDiary(candidate, { recoveryCode: original.recoveryCode }, nextContext), next, {
      ...context,
      revision: 9,
    });
    await expect(unlockDiary(reset.file, { recoveryCode: original.recoveryCode }, { ...context, revision: 9 })).rejects.toThrow();
    await expect(unlockDiary(reset.freshBackup, { recoveryCode: reset.recoveryCode }, backup)).resolves.toEqual(data);
  });
  it('refuses another profile, another operation and a newer revision', () => {
    const store = storage();
    stage(store, change());
    expect(() => stage(store, change())).toThrow('conflict');
    expect(() => reconcile(store, { ...confirmed, owner: 'other' }, changeId)).toThrow('unconfirmed');
    expect(() => reconcile(store, confirmed, 'other')).toThrow('unconfirmed');
    store.revision++;
    expect(() => reconcile(store, confirmed, changeId)).toThrow('conflict');
    expect(store.active).toBe(original.file);
  });
  it('cannot stage a new password with invalid credentials or a mismatched account', async () => {
    await expect(preparePasswordChange(original.file, context, 'wrong', next)).rejects.toThrow();
    await expect(preparePasswordChange(original.file, { ...context, owner: 'other' }, previous, next)).rejects.toThrow();
    await expect(preparePasswordChange(original.file, context, previous, 'short')).rejects.toThrow();
  });
});
