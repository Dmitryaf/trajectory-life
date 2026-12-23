import 'fake-indexeddb/auto';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { assertJournalVersion } from '@/features/journal/version';
import { loadCloudSyncBase, saveCloudSyncBase } from '@/features/sync/base';
import { useAppStore } from '@/stores/app';
import { emptyDailyEntry } from '@/types';
import type { SelfReminder } from '@/model/selfReminder';

const original: SelfReminder = {
  id: 'existing',
  category: 'principle',
  title: 'Пример',
  text: 'Первая строка',
  createdAt: '2026-10-12T10:00:00.000Z',
};
const recent: SelfReminder = { ...original, id: 'new', text: 'Вторая строка', principleGroup: 'practice', order: 2 };
const localDraft = { key: 'result:new', value: '{"note":"Черновик"}', baseline: 'null', updatedAt: original.createdAt };

beforeEach(async () => {
  await db.delete();
  await db.open();
  setActivePinia(createPinia());
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

describe('self-reminder persistence', () => {
  it('reorders across old groups without touching pins and rejects a stale list', async () => {
    const store = useAppStore();
    const pin = { ...original, id: 'pin', pinned: true, order: 7 };
    await store.importSelfReminders([pin, original, recent]);
    await store.movePrinciple(original, -1);
    expect(await db.selfReminders.get(original.id)).toMatchObject({ order: 0 });
    expect(await db.selfReminders.get(recent.id)).toMatchObject({ order: 1, principleGroup: 'practice' });
    expect(await db.selfReminders.get(pin.id)).toEqual(pin);
    await db.selfReminders.update(recent.id, { text: 'Из другой вкладки' });
    await expect(store.movePrinciple(original, 1)).rejects.toMatchObject({ name: 'JournalChangedError' });
    expect(await db.selfReminders.get(original.id)).toMatchObject({ order: 0 });
    expect(await db.selfReminders.get(recent.id)).toMatchObject({ order: 1, text: 'Из другой вкладки' });
  });
  it('leaves the old tab a readable merge base when a newer snapshot is saved', async () => {
    const store = useAppStore();
    const previous = { ...store.exportData(), version: 14, selfReminders: [original] };
    await db.cloudSyncBases.add({ userId: 'owner', revision: 4, snapshot: previous });
    expect((await loadCloudSyncBase('owner'))?.revision).toBe(4);
    await db.cloudSyncBases.add({ userId: 'v16:owner', revision: 5, snapshot: { ...previous, version: 16 } });
    expect(await loadCloudSyncBase('owner')).toMatchObject({ revision: 5, snapshot: { version: 16, selfReminders: [original] } });
    await db.cloudSyncBases.add({ userId: 'v17:owner', revision: 6, snapshot: { ...previous, version: 17 } });
    expect((await loadCloudSyncBase('owner'))?.revision).toBe(6);
    await saveCloudSyncBase('owner', 7, { ...store.exportData(), selfReminders: [recent] });
    expect(await db.cloudSyncBases.get('owner')).toMatchObject({ revision: 4, snapshot: { version: 14 } });
    expect(await loadCloudSyncBase('owner')).toMatchObject({ revision: 7, snapshot: { version: 18, selfReminders: [recent] } });
  });

  it('keeps manual order changes inside the same section and pin state', async () => {
    const store = useAppStore();
    const row = { ...original, section: 'Личное', order: 0 };
    const sibling = { ...recent, section: row.section };
    const elsewhere = { ...recent, id: 'other', section: 'Друзья', order: 1 };
    const pinned = { ...row, id: 'pin', pinned: true, order: 7 };
    await store.importSelfReminders([row, sibling, elsewhere, pinned]);
    await store.movePrinciple(sibling, -1);
    expect(await db.selfReminders.get(row.id)).toMatchObject({ order: 1 });
    expect(await db.selfReminders.get(sibling.id)).toMatchObject({ order: 0 });
    expect(await db.selfReminders.get(elsewhere.id)).toEqual(elsewhere);
    expect(await db.selfReminders.get(pinned.id)).toEqual(pinned);
  });

  it('renames active and archived principles atomically, retaining order and identity through snapshots', async () => {
    const store = useAppStore();
    const first = await store.saveSelfReminder({ category: 'principle', text: 'Один', pinned: true, order: 1, section: ' Личное ' }, null);
    const second = await store.saveSelfReminder({ category: 'principle', text: 'Два', archived: true, section: 'Личное' }, null);
    const other = await store.saveSelfReminder({ category: 'principle', text: 'Три', section: 'Друзья' }, null);
    await expect(store.renamePrincipleSection('Личное', 'Друзья')).rejects.toThrow('уже есть');
    await store.renamePrincipleSection('Личное', 'Семья');
    const copy = JSON.parse(JSON.stringify(store.exportData()));
    await saveCloudSyncBase('owner', 9, copy);
    expect((await loadCloudSyncBase('owner'))?.snapshot.selfReminders).toContainEqual({ ...first, section: 'Семья' });
    await store.importData(copy);
    store.unload();
    await store.load();
    expect(store.selfReminders).toEqual(expect.arrayContaining([{ ...first, section: 'Семья' }, { ...second, section: 'Семья' }, other]));
    await db.selfReminders.put({ ...second, section: 'Семья', text: 'Правка из другой вкладки' });
    await expect(store.renamePrincipleSection('Семья', '')).rejects.toMatchObject({ name: 'JournalChangedError' });
    expect((await db.selfReminders.get(first.id))?.section).toBe('Семья');
    await store.load();
    await store.renamePrincipleSection('Семья', '');
    expect(store.selfReminders.filter((item) => item.section)).toEqual([other]);
    expect(await db.selfReminders.get(second.id)).toMatchObject({ archived: true, text: 'Правка из другой вкладки' });
  });

  it('keeps new fields across edit, reload and backup and clears principle-only fields on conversion', async () => {
    const store = useAppStore();
    await db.selfReminders.add(original);
    await store.load();
    const updated = await store.saveSelfReminder(
      { text: 'Правка', category: 'principle', principleGroup: 'foresight', section: 'Семья', pinned: true, archived: true, order: 3 },
      store.selfReminders[0]!,
    );
    const changed = await store.saveSelfReminder({ category: 'principle', text: 'Только текст' }, updated);
    const backup = store.exportData();
    expect(backup.version).toBe(18);
    await store.importData(backup);
    store.unload();
    await store.load();
    expect(store.selfReminders).toEqual([changed]);
    expect(changed).toMatchObject({
      id: original.id,
      createdAt: original.createdAt,
      text: 'Только текст',
      principleGroup: 'foresight',
      pinned: true,
      archived: true,
      order: 3,
    });
    const converted = await store.saveSelfReminder({ category: 'lesson', text: changed.text }, changed);
    expect(converted).toMatchObject({ id: original.id, createdAt: original.createdAt, archived: true, order: 3 });
    expect(converted).not.toHaveProperty('principleGroup');
    expect(converted).not.toHaveProperty('pinned');
    expect(converted).not.toHaveProperty('section');
  });

  it('refuses writes through a pre-upgrade editor baseline after metadata is added in another tab', async () => {
    await db.selfReminders.add(original);
    const before = await db.selfReminders.get(original.id);
    const store = useAppStore();
    await store.saveSelfReminder({ ...original, pinned: true }, original);
    await expect(
      db.transaction('rw', db.selfReminders, async () => {
        assertJournalVersion(await db.selfReminders.get(original.id), before);
        await db.selfReminders.put({ ...original, text: 'Старая вкладка' });
      }),
    ).rejects.toMatchObject({ name: 'JournalChangedError' });
    expect(await db.selfReminders.get(original.id)).toMatchObject({ pinned: true, text: original.text });
  });

  it('rechecks IDs inside the transaction, preserves existing versions and leaves unrelated storage intact', async () => {
    const store = useAppStore();
    await store.load();
    const day = emptyDailyEntry('2026-12-01');
    await db.dailyEntries.add(day);
    await db.editorDrafts.add(localDraft);
    const edited = { ...original, text: 'Личная правка', archived: true };
    await db.selfReminders.add(edited);
    const settings = await db.settings.toArray();
    const [first, repeated] = await Promise.all([
      store.importSelfReminders([original, recent]),
      store.importSelfReminders([original, recent]),
    ]);
    expect(first).toEqual({ added: 1, existing: 1 });
    expect(repeated).toEqual({ added: 0, existing: 2 });
    expect(store.selfReminders).toEqual([edited, recent]);
    expect(await db.dailyEntries.toArray()).toEqual([day]);
    expect(await db.editorDrafts.toArray()).toEqual([localDraft]);
    expect(await db.settings.toArray()).toEqual(settings);
  });

  it('rolls back a partial failing write and rejects a preview from a previous owner', async () => {
    const store = useAppStore();
    const bulkAdd = db.selfReminders.bulkAdd.bind(db.selfReminders);
    const observed = vi.spyOn(db.selfReminders, 'bulkAdd').mockImplementationOnce((items) =>
      bulkAdd(items.slice(0, 1)).then(() => {
        throw new Error('test write failure');
      }),
    );
    await expect(store.importSelfReminders([original, recent])).rejects.toThrow('test write failure');
    expect(await db.selfReminders.count()).toBe(0);
    observed.mockRestore();
    const scope = store.createCloudOperationScope();
    store.unload();
    await expect(store.importSelfReminders([original], scope)).rejects.toMatchObject({ name: 'CloudOperationCancelledError' });
    expect(await db.selfReminders.count()).toBe(0);
  });
});
