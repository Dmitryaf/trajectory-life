import { describe, expect, it } from 'vitest';
import { emptyDailyEntry, emptyMonthlyReview, emptyWeeklyReview, defaultSettings } from '@/types';
import { BACKUP_VERSION } from '@/features/backup/version';
import type { ExportPayload } from '@/features/backup/snapshot';
import { CloudMergeConflictError, mergeCloudSnapshots } from '../merge';

function emptyPayload(): ExportPayload {
  return {
    version: BACKUP_VERSION,
    exportedAt: '2026-08-20T10:00:00.000Z',
    dailyEntries: [],
    results: [],
    lifeEvents: [],
    weeklyReviews: [],
    monthlyReviews: [],
    settings: structuredClone(defaultSettings),
  };
}

describe('cloud snapshot merge', () => {
  it('moves a favorite with a renumbered result and merges independent marks', () => {
    const base = emptyPayload();
    const local = emptyPayload();
    const remote = emptyPayload();
    const record = { id: 1, date: '2026-07-14', area: 'career', createdAt: '2026-07-14T12:00:00Z', note: '', title: 'Первая встреча' };
    local.results = [record];
    remote.results = [{ ...record, title: 'Вторая встреча' }];
    remote.dailyEntries = [{ ...emptyDailyEntry(record.date), importantFact: 'Важный день' }];
    local.settings.journalFavorites = { 'result:1': true };
    remote.settings.journalFavorites = { 'day:2026-07-14': true };
    const merged = mergeCloudSnapshots(base, local, remote);
    expect(merged.results.find((r) => r.title === record.title)?.id).toBe(2);
    expect(merged.settings.journalFavorites).toEqual({ 'day:2026-07-14': true, 'result:2': true });
    expect(local.settings.journalFavorites).toEqual({ 'result:1': true });
  });
  it('keeps new notes, area-only days and historical context across the v16 boundary', () => {
    const old = { ...emptyDailyEntry('2026-08-20'), contextNote: 'Поездка', contextFactors: ['screen'], specialDay: 'travel' as const };
    const base = { ...emptyPayload(), version: 16, dailyEntries: [old] };
    const local = { ...emptyPayload(), dailyEntries: [{ ...old, sleepNote: 'Всю ночь стучали колёса.' }] };
    const remote = { ...base, dailyEntries: [old, { ...emptyDailyEntry('2026-08-21'), lifeAreas: ['family', 'sport'] }] };
    const combined = mergeCloudSnapshots(base, local, remote);
    expect(combined.dailyEntries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sleepNote: 'Всю ночь стучали колёса.',
          contextNote: 'Поездка',
          specialDay: 'travel',
          contextFactors: ['screen'],
        }),
        expect.objectContaining({ lifeAreas: ['family', 'sport'], importantFact: '', activities: [] }),
      ]),
    );
  });

  it('preserves week and month impressions when merging against a legacy cloud snapshot', () => {
    const week = emptyWeeklyReview('2026-08-24');
    const month = emptyMonthlyReview('2026-08-01');
    const { impression: weekImpression, ...oldWeek } = week;
    const { impression: monthImpression, ...oldMonth } = month;
    const base = { ...emptyPayload(), version: 13, weeklyReviews: [oldWeek], monthlyReviews: [oldMonth] };
    const local = { ...emptyPayload(), weeklyReviews: [{ ...week, impression: 'Неделя запомнилась тишиной' }], monthlyReviews: [month] };
    const remote = { ...emptyPayload(), weeklyReviews: [week], monthlyReviews: [{ ...month, impression: 'Месяц запомнился поездками' }] };
    const merged = mergeCloudSnapshots(base, local, remote);
    expect(merged.weeklyReviews).toEqual(local.weeklyReviews);
    expect(merged.monthlyReviews).toEqual(remote.monthlyReviews);
  });
  it('merges independent self-reminders from two devices', () => {
    const base = { ...emptyPayload(), version: 11 };
    const started = { category: 'lesson', text: 'Один вывод', createdAt: '2026-08-20T10:00:00.000Z' };
    const local = { ...emptyPayload(), selfReminders: [{ ...started, id: 'left' }] };
    const remote = { ...emptyPayload(), selfReminders: [{ ...started, id: 'right', text: 'Другой вывод' }] };
    expect(mergeCloudSnapshots(base, local, remote).selfReminders).toEqual([...local.selfReminders, ...remote.selfReminders]);
  });

  it('merges a self-reminder title added independently of a body edit', () => {
    const item = { id: 'one', category: 'principle', text: 'Запись', createdAt: '2026-08-20T10:00:00.000Z' };
    const base = { ...emptyPayload(), version: 12, selfReminders: [item] };
    const local = { ...emptyPayload(), selfReminders: [{ ...item, title: 'Заголовок' }] };
    const remote = { ...emptyPayload(), selfReminders: [{ ...item, text: 'Изменённый текст' }] };
    expect(mergeCloudSnapshots(base, local, remote).selfReminders).toEqual([{ ...item, title: 'Заголовок', text: 'Изменённый текст' }]);
  });

  it('protects a self-reminder edited on one device and removed on another', () => {
    const item = { id: 'one', category: 'principle', text: 'Исходный текст', createdAt: '2026-08-20T10:00:00.000Z' };
    const base = { ...emptyPayload(), selfReminders: [item] };
    const local = { ...base, selfReminders: [{ ...item, text: 'Новая редакция' }] };
    const remote = { ...base, selfReminders: [] };
    expect(() => mergeCloudSnapshots(base, local, remote)).toThrowError(
      expect.objectContaining({ conflicts: [{ path: 'selfReminders[one]', kind: 'edit_delete' }] }),
    );
  });

  it('merges a reminder edit with pinning and archiving while protecting a conflicting group change', () => {
    const item = {
      id: 'one',
      category: 'principle',
      principleGroup: 'foundation',
      text: 'Исходный текст',
      createdAt: '2026-08-20T10:00:00.000Z',
    };
    const base = { ...emptyPayload(), selfReminders: [item] };
    const local = { ...base, selfReminders: [{ ...item, text: 'Изменённый текст' }] };
    const remote = { ...base, selfReminders: [{ ...item, pinned: true, archived: true }] };
    expect(mergeCloudSnapshots(base, local, remote).selfReminders).toEqual([
      { ...item, text: 'Изменённый текст', pinned: true, archived: true },
    ]);

    expect(() =>
      mergeCloudSnapshots(
        base,
        { ...base, selfReminders: [{ ...item, principleGroup: 'practice' }] },
        { ...base, selfReminders: [{ ...item, principleGroup: 'foresight' }] },
      ),
    ).toThrowError(expect.objectContaining({ conflicts: [{ path: 'selfReminders[one].principleGroup', kind: 'both_changed' }] }));
  });

  it('preserves independent section and text changes and reports competing moves', () => {
    const item = { id: 'p', category: 'principle', section: 'Семья', text: 'Исходный текст', createdAt: '2026-08-20T10:00:00.000Z' };
    const base = { ...emptyPayload(), selfReminders: [item] };
    const local = { ...base, selfReminders: [{ ...item, section: 'Близкие' }] };
    const remote = { ...base, selfReminders: [{ ...item, text: 'Изменённый текст', pinned: true }] };
    expect(mergeCloudSnapshots(base, local, remote).selfReminders).toEqual([
      { ...item, section: 'Близкие', text: 'Изменённый текст', pinned: true },
    ]);
    expect(() => mergeCloudSnapshots(base, local, { ...base, selfReminders: [{ ...item, section: 'Общение' }] })).toThrowError(
      expect.objectContaining({ conflicts: [{ path: 'selfReminders[p].section', kind: 'both_changed' }] }),
    );
  });

  it('keeps independent field edits made on two devices', () => {
    const entry = { ...emptyDailyEntry('2026-08-20'), energy: 3, importantFact: '' };
    const base = { ...emptyPayload(), dailyEntries: [entry] };
    const local = { ...base, dailyEntries: [{ ...entry, energy: 4 }] };
    const remote = { ...base, dailyEntries: [{ ...entry, importantFact: 'Изменение с телефона' }] };

    const merged = mergeCloudSnapshots(base, local, remote);

    expect(merged.dailyEntries[0]).toMatchObject({ energy: 4, importantFact: 'Изменение с телефона' });
  });

  it('merges independent settings fields', () => {
    const base = emptyPayload();
    const local = { ...base, settings: { ...base.settings, activeFocusTitle: 'Новая цель' } };
    const remote = { ...base, settings: { ...base.settings, focusOutcomeCriterion: 'Готовый результат' } };

    const merged = mergeCloudSnapshots(base, local, remote);

    expect(merged.settings.activeFocusTitle).toBe('Новая цель');
    expect(merged.settings.focusOutcomeCriterion).toBe('Готовый результат');
  });

  it('blocks two different edits to the same field', () => {
    const entry = { ...emptyDailyEntry('2026-08-20'), energy: 3 };
    const base = { ...emptyPayload(), dailyEntries: [entry] };
    const local = { ...base, dailyEntries: [{ ...entry, energy: 4 }] };
    const remote = { ...base, dailyEntries: [{ ...entry, energy: 2 }] };

    expect(() => mergeCloudSnapshots(base, local, remote)).toThrowError(
      expect.objectContaining<Partial<CloudMergeConflictError>>({
        conflicts: [{ path: 'dailyEntries[2026-08-20].energy', kind: 'both_changed' }],
      }),
    );
  });

  it('blocks an edit on one device when the other deleted the same entry', () => {
    const entry = { ...emptyDailyEntry('2026-08-20'), importantFact: 'Исходная запись' };
    const base = { ...emptyPayload(), dailyEntries: [entry] };
    const local = { ...base, dailyEntries: [] };
    const remote = { ...base, dailyEntries: [{ ...entry, importantFact: 'Изменение с телефона' }] };

    expect(() => mergeCloudSnapshots(base, local, remote)).toThrowError(
      expect.objectContaining<Partial<CloudMergeConflictError>>({
        conflicts: [{ path: 'dailyEntries[2026-08-20]', kind: 'edit_delete' }],
      }),
    );
  });

  it('blocks a local edit when the other device deleted the same entry', () => {
    const entry = { ...emptyDailyEntry('2026-08-20'), importantFact: 'Исходная запись' };
    const base = { ...emptyPayload(), dailyEntries: [entry] };
    const local = { ...base, dailyEntries: [{ ...entry, importantFact: 'Изменение с компьютера' }] };
    const remote = { ...base, dailyEntries: [] };

    expect(() => mergeCloudSnapshots(base, local, remote)).toThrowError(
      expect.objectContaining<Partial<CloudMergeConflictError>>({
        conflicts: [{ path: 'dailyEntries[2026-08-20]', kind: 'edit_delete' }],
      }),
    );
  });

  it('blocks different changes to an atomic settings list', () => {
    const base = emptyPayload();
    const local = { ...base, settings: { ...base.settings, activeLifeAreas: ['health'] } };
    const remote = { ...base, settings: { ...base.settings, activeLifeAreas: ['career'] } };

    expect(() => mergeCloudSnapshots(base, local, remote)).toThrowError(
      expect.objectContaining<Partial<CloudMergeConflictError>>({
        conflicts: [{ path: 'settings.activeLifeAreas', kind: 'both_changed' }],
      }),
    );
  });

  it('preserves two new journal records that received the same local id', () => {
    const base = emptyPayload();
    const local = {
      ...base,
      results: [{ id: 1, date: '2026-08-20', area: 'career', title: 'С компьютера', note: '', createdAt: '2026-08-20T10:00:00Z' }],
    };
    const remote = {
      ...base,
      results: [{ id: 1, date: '2026-08-20', area: 'health', title: 'С телефона', note: '', createdAt: '2026-08-20T10:01:00Z' }],
    };

    const merged = mergeCloudSnapshots(base, local, remote);

    expect(merged.results.map((record) => record.title).sort()).toEqual(['С компьютера', 'С телефона']);
    expect(new Set(merged.results.map((record) => record.id)).size).toBe(2);
  });
});
