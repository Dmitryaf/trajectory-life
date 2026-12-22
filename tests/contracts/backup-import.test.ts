import 'fake-indexeddb/auto';
import { createPinia, setActivePinia } from 'pinia';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db';
import { normalizeSnapshot } from '@/features/backup/snapshot';
import { buildAiReportCustomRangePayload } from '@/features/export/payload';
import { BACKUP_VERSION, SETTINGS_VERSION } from '@/model/dataVersions';
import { useAppStore, type ExportPayload } from '@/stores/app';
import { defaultSettings, emptyDailyEntry, emptyWeeklyReview } from '@/types';

beforeEach(async () => {
  await db.delete();
  await db.open();
  setActivePinia(createPinia());
});

afterAll(async () => {
  await db.delete();
});

describe('backup import', () => {
  it('distinguishes plain entries from outcomes in IndexedDB, JSON, snapshots, editing and export', async () => {
    const store = useAppStore();
    const date = '2026-07-14';
    const base = { date, title: 'День у озера', note: 'День у озера', area: 'unassigned' as const };
    const id = await store.addResult({ ...base, kind: 'entry' });
    await store.addResult({ ...base, title: 'Собрал палатку' });
    await store.load();
    const saved = store.results.find((row) => row.id === id)!;
    expect(saved.kind).toBe('entry');
    await store.updateResult({ ...saved, note: 'Весь день у озера' }, saved);
    const copy = normalizeSnapshot(JSON.parse(JSON.stringify(store.exportData())));
    await store.importData(copy);
    await store.load();
    expect(store.results).toHaveLength(2);
    expect(store.results.find((row) => row.id !== id)).not.toHaveProperty('kind');
    expect(await db.results.get(id!)).toMatchObject({ kind: 'entry', note: 'Весь день у озера' });
    const report = buildAiReportCustomRangePayload(date, date, {
      entries: [],
      results: store.results,
      lifeEvents: [],
      reviews: [],
      monthlyReviews: [],
      settings: store.settings,
    });
    expect(report.results.find((row) => row.id === id)?.kind).toBe('entry');
  });

  it('keeps manual favorites in IndexedDB and JSON, outside the analysis export', async () => {
    const store = useAppStore();
    const date = '2026-07-20';
    await store.importData(
      validBackup({ version: 17, settings: { settingsVersion: 15 }, dailyEntries: [{ date, importantFact: 'В парке' }] }),
    );
    expect(store.settings.journalFavorites).toEqual({});
    const marks = { 'day:2026-07-20': true } as const;
    await store.saveSettings({ ...store.settings, journalFavorites: { ...marks } });
    await store.load();
    expect(store.settings.journalFavorites).toEqual(marks);
    const snapshot = JSON.parse(JSON.stringify(store.exportData()));
    snapshot.settings.journalFavorites.invalid = true;
    snapshot.settings.journalFavorites['event:7'] = true;
    await store.importData(snapshot);
    expect((await db.settings.get('main'))?.journalFavorites).toEqual(marks);
    const report = buildAiReportCustomRangePayload(date, date, {
      entries: store.dailyEntries,
      results: [],
      lifeEvents: [],
      reviews: [],
      monthlyReviews: [],
      settings: store.settings,
    });
    expect(JSON.stringify(report)).not.toContain('journalFavorites');
    await store.importData(validBackup());
    expect(store.settings.journalFavorites).toEqual({});
  });
  it('retains the exact question across IndexedDB, editing, snapshots, JSON without the source question', async () => {
    const store = useAppStore();
    const question = { id: 'q-7', text: 'Какие взгляды я пересмотрел?' };
    const answer = { date: '2026-07-14', type: 'insight' as const, title: 'Мысль', note: 'Изменил мнение после разговора', question };
    await store.addLifeEvent(answer);
    await store.load();
    const saved = store.lifeEvents[0]!;
    expect(saved.question).toEqual(question);
    await store.updateLifeEvent({ ...saved, note: 'Новый ответ' }, saved);
    const copy = JSON.parse(JSON.stringify(store.exportData()));
    const snapshot = normalizeSnapshot(copy);
    expect(snapshot.lifeEvents).toMatchObject([{ question, note: 'Новый ответ' }]);
    await store.importData(snapshot);
    expect((await db.lifeEvents.toArray())[0]?.question).toEqual(question);
    expect(normalizeSnapshot(validBackup({ lifeEvents: [{ ...answer, type: 'event' }] })).lifeEvents?.[0]).not.toHaveProperty('question');
  });

  it('retains the historical work layout and labels across JSON, snapshots, IndexedDB and analysis export', async () => {
    const store = useAppStore();
    const date = '2026-07-14';
    const option = { id: 'custom:career:meeting', label: 'Планёрка' };
    const entry = { date, activeDailyBlocksSnapshot: ['career', 'movement'], careerStates: [option.id] };
    await store.importData(
      validBackup({
        settings: { ...defaultSettings, activeDailyBlocks: ['career', 'movement'], customCareerOptions: [option] },
        dailyEntries: [{ ...emptyDailyEntry(date), ...entry, recordedFields: ['careerStates'] }],
      }),
    );
    const copy = normalizeSnapshot(JSON.parse(JSON.stringify(store.exportData())));
    await store.importData(copy);
    await store.load();
    expect(await db.dailyEntries.get(date)).toMatchObject(entry);
    expect(store.settings.customCareerOptions).toMatchObject([option]);
    const report = buildAiReportCustomRangePayload(date, date, {
      entries: store.dailyEntries,
      results: [],
      lifeEvents: [],
      reviews: [],
      monthlyReviews: [],
      settings: store.settings,
    });
    expect(report.entries).toMatchObject([entry]);
    expect(report.labels.career).toContainEqual(expect.objectContaining(option));
  });

  it('only writes changed days on startup and leaves the migrated archive alone on reload', async () => {
    const store = useAppStore();
    const saved = await store.saveEntry({ ...emptyDailyEntry('2026-07-20'), energy: 3 });
    const old = { ...emptyDailyEntry('2026-07-21'), importantFact: 'Прогулка', recordedFields: [] };
    await db.dailyEntries.put(old);
    const writes = vi.spyOn(db.dailyEntries, 'bulkPut');
    try {
      await store.load();
      expect(writes).toHaveBeenCalledTimes(1);
      expect(writes.mock.calls[0]?.[0]).toEqual([
        expect.objectContaining({ date: old.date, recordedFields: expect.arrayContaining(['importantFact']) }),
      ]);
      expect(await db.dailyEntries.get(saved.date)).toEqual(saved);
      expect(await db.dailyEntries.get(old.date)).toEqual(store.entryByDate(old.date));
      writes.mockClear();
      await store.load();
      expect(writes).not.toHaveBeenCalled();
    } finally {
      writes.mockRestore();
    }
  });

  it('preserves saved result areas and leaves uncategorized results unassigned after restore', async () => {
    const store = useAppStore();
    const record = { date: '2026-08-12', title: 'Синтетическая запись' };
    await store.importData({
      ...validBackup(),
      version: 11,
      results: [record, { ...record, area: 'career' }, { ...record, area: 'custom:life:existing' }],
    });
    const areas = () => store.results.map((result) => result.area).sort();
    expect(areas()).toEqual(['career', 'custom:life:existing', 'unassigned']);
    await store.importData(store.exportData());
    expect(areas()).toEqual(['career', 'custom:life:existing', 'unassigned']);
    await expect(store.importData({ ...validBackup(), results: [{ ...record, area: 17 }] })).rejects.toThrow('area');
  });

  it('keeps saved self-reminders through local reload and backup restore, rejects stale deletes, and reads old backups', async () => {
    const store = useAppStore();
    const first = await store.saveSelfReminder({ category: 'principle', text: '  Проверять предположения  ' }, null);
    const edited = await store.saveSelfReminder(
      { category: 'question', title: '  Вопрос месяца  ', text: 'Что можно проверить сегодня?' },
      first,
    );
    expect(edited.title).toBe('Вопрос месяца');
    await expect(store.removeSelfReminder(first)).rejects.toMatchObject({ name: 'JournalChangedError' });
    expect(store.selfReminders).toEqual([edited]);
    expect(first.text).toBe('Проверять предположения');

    const backup = store.exportData();
    store.unload();
    await store.load();
    expect(store.selfReminders).toEqual([edited]);
    await store.clearAll({ syncCloud: false });
    expect(await db.selfReminders.count()).toBe(0);
    await store.importData(backup);
    expect(store.selfReminders).toEqual([edited]);
    await expect(store.importData({ ...backup, selfReminders: [edited, edited] })).rejects.toThrow('Повторяющееся поле');
    expect(store.selfReminders).toEqual([edited]);

    await store.importData({ ...backup, version: 12, selfReminders: [first] });
    expect(store.selfReminders).toEqual([first]);
    await store.importData({ ...validBackup(), version: 11 });
    expect(store.selfReminders).toEqual([]);
  });

  it('keeps a newer day and its draft when an editor saves against a stale version', async () => {
    const store = useAppStore();
    const initial = await store.saveEntry({ ...emptyDailyEntry('2026-07-21'), importantFact: 'Исходный текст' });
    const next = await store.saveEntry({ ...initial, importantFact: 'Версия из другой вкладки' }, initial.updatedAt);
    await store.saveDailyEntryDraft({ ...initial, importantFact: 'Мой текст' });

    await expect(store.saveEntry({ ...initial, importantFact: 'Мой текст' }, initial.updatedAt)).rejects.toMatchObject({
      name: 'DailyEntryChangedError',
      current: next,
    });
    expect(await db.dailyEntries.get(initial.date)).toEqual(next);
    expect((await db.dailyEntryDrafts.get(initial.date))?.entry.importantFact).toBe('Мой текст');
  });

  it('keeps a daily draft local, restores it on load, and removes it when the day is saved', async () => {
    const store = useAppStore();
    const draftEntry = {
      ...emptyDailyEntry('2026-07-21'),
      importantFact: 'Несохранённая мысль',
    };

    await store.saveDailyEntryDraft(draftEntry);
    expect(store.draftByDate('2026-07-21')?.entry.importantFact).toBe('Несохранённая мысль');
    const cloudPayload = store.exportData();
    expect(cloudPayload).not.toHaveProperty('dailyEntryDrafts');

    await store.importData(cloudPayload, { syncCloud: false, preserveDailyDrafts: true });
    expect(store.draftByDate('2026-07-21')?.entry.importantFact).toBe('Несохранённая мысль');

    store.unload();
    await store.load();
    expect(store.draftByDate('2026-07-21')?.entry.importantFact).toBe('Несохранённая мысль');

    await store.saveEntry(draftEntry);
    expect(store.draftByDate('2026-07-21')).toBeUndefined();
    expect(await db.dailyEntryDrafts.get('2026-07-21')).toBeUndefined();
    expect(store.entryByDate('2026-07-21')?.importantFact).toBe('Несохранённая мысль');

    await store.saveDailyEntryDraft({ ...emptyDailyEntry('2026-07-22'), importantFact: 'Личный черновик' });
    await store.clearAll({ syncCloud: false });
    expect(store.dailyEntryDrafts).toEqual([]);
    expect(await db.dailyEntryDrafts.count()).toBe(0);
  });

  it('keeps a local draft usable when an imported cloud copy no longer contains its experiment', async () => {
    const store = useAppStore();
    const localSettings = experimentSettings({
      active: true,
      id: 'local-experiment',
      startDate: '2026-07-20',
      endDate: '2026-07-24',
    });
    await store.saveSettings(localSettings);
    await store.saveDailyEntryDraft({
      ...emptyDailyEntry('2026-07-21'),
      importantFact: 'Не потерять основной текст черновика',
      experimentId: 'local-experiment',
      experimentCompleted: false,
      experimentNote: 'Условие выполнить не получилось',
    });

    await store.importData(validBackup(), { syncCloud: false, preserveDailyDrafts: true });

    expect(store.draftByDate('2026-07-21')?.entry).toMatchObject({
      importantFact: 'Не потерять основной текст черновика',
      experimentId: null,
      experimentCompleted: false,
      experimentNote: 'Условие выполнить не получилось',
    });
    await expect(store.saveEntry(store.draftByDate('2026-07-21')!.entry)).resolves.toMatchObject({
      importantFact: 'Не потерять основной текст черновика',
      experimentId: null,
    });
  });

  it('returns the normalized daily entry that was actually stored', async () => {
    const store = useAppStore();
    const saved = await store.saveEntry({
      ...emptyDailyEntry('2026-07-21'),
      careerState: 'preparation',
      careerStates: ['external'],
      sleepMinutes: 24 * 60 + 1,
      updatedAt: '',
    });

    expect(saved).toMatchObject({
      date: '2026-07-21',
      careerState: 'external',
      careerStates: ['external'],
      sleepMinutes: null,
    });
    expect(saved.updatedAt).not.toBe('');
    expect(store.entryByDate('2026-07-21')).toEqual(saved);
    expect(await db.dailyEntries.get('2026-07-21')).toEqual(saved);
  });

  it('replaces current data and migrates a version 1 backup to the current model', async () => {
    await db.dailyEntries.put({
      ...emptyDailyEntry('2026-07-21'),
      importantFact: 'Эта запись должна быть заменена',
      updatedAt: '2026-07-21T10:00:00.000Z',
    });

    const oldBackup = {
      version: 1,
      exportedAt: '2025-02-02T10:00:00.000Z',
      dailyEntries: [
        {
          date: '2025-02-01',
          bedtime: '23:40',
          wakeTime: '07:30',
          sleepMinutes: 430,
          sleepQuality: 4,
          energy: 3,
          careerState: 'external',
          activities: ['walk'],
          nutritionState: 'neutral',
          lifeAreas: ['family'],
          importantFact: 'Старая запись сохранена',
          experimentCompleted: null,
          updatedAt: '2025-02-01T20:00:00.000Z',
        },
      ],
      results: [
        {
          id: 1,
          date: '2025-02-01',
          area: 'career',
          title: 'Получен ответ',
          createdAt: '2025-02-01T20:00:00.000Z',
        },
      ],
      weeklyReviews: [
        {
          weekStart: '2025-01-27',
          results: ['Получен ответ'],
          support: 'Режим',
          obstacle: '',
          nextLever: 'Продолжить',
          updatedAt: '2025-02-02T20:00:00.000Z',
        },
      ],
      settings: {
        id: 'main',
        settingsVersion: 1,
        activeLifeAreas: ['family', 'spiritual'],
      },
    } as unknown as ExportPayload;

    const store = useAppStore();
    await store.importData(oldBackup, { syncCloud: false });

    expect(store.dailyEntries).toHaveLength(1);
    expect(store.dailyEntries[0]).toMatchObject({
      date: '2025-02-01',
      careerState: 'external',
      careerStates: ['external'],
      activitiesRecorded: true,
      lifeAreasRecorded: true,
      contextFactorsRecorded: false,
      timeInBedMinutes: null,
      importantFact: 'Старая запись сохранена',
    });
    expect(store.results).toHaveLength(1);
    expect(store.results[0].note).toBe('');
    expect(store.lifeEvents).toEqual([]);
    expect(store.monthlyReviews).toEqual([]);
    expect(store.weeklyReviews[0].ifThenPlan).toBe('');
    expect(store.weeklyReviews[0].highlights).toEqual(['', '', '']);
    expect(store.weeklyReviews[0].stateContext).toBe('');
    expect(store.settings.settingsVersion).toBe(SETTINGS_VERSION);
    expect(store.settings.firstUse.status).toBe('available');
    expect(store.settings.activeDailyBlocks).toEqual(['sleep', 'context', 'career', 'movement', 'nutrition']);
    expect(store.settings.activeLifeAreas).toEqual(['family']);

    const storedDates = await db.dailyEntries.toCollection().primaryKeys();
    expect(storedDates).toEqual(['2025-02-01']);

    const exported = store.exportData();
    expect(exported.version).toBe(BACKUP_VERSION);
    expect(exported).not.toHaveProperty('firstUseFunnel');
    expect(exported.dailyEntries[0].careerStates).toEqual(['external']);
    expect(exported.monthlyReviews).toEqual([]);
  });

  it('round-trips approximate weekly highlights and state context', async () => {
    const store = useAppStore();
    await store.saveReview({
      ...emptyWeeklyReview('2026-07-20'),
      coveredThrough: '2026-07-24',
      highlights: ['Важный разговор изменил планы', 'Появилась новая мысль о проекте', ''],
      stateContext: 'Неделя была тяжёлой из-за болезни и нехватки сна.',
    });
    await store.saveSettings({
      ...store.settings,
      firstUse: {
        status: 'in_progress',
        weekStart: '2026-07-20',
        periodEnd: '2026-07-24',
        lastStep: 'state_context',
        overviewSeen: false,
        updatedAt: '2026-07-27T10:00:00.000Z',
      },
    });

    const exported = store.exportData();
    expect(exported.version).toBe(BACKUP_VERSION);
    expect(exported.weeklyReviews[0]).toMatchObject({
      highlights: ['Важный разговор изменил планы', 'Появилась новая мысль о проекте', ''],
      stateContext: 'Неделя была тяжёлой из-за болезни и нехватки сна.',
      coveredThrough: '2026-07-24',
    });

    await store.clearAll({ syncCloud: false });
    await store.importData(exported, { syncCloud: false });

    expect(store.weeklyReviews[0]).toMatchObject({
      highlights: ['Важный разговор изменил планы', 'Появилась новая мысль о проекте', ''],
      stateContext: 'Неделя была тяжёлой из-за болезни и нехватки сна.',
      coveredThrough: '2026-07-24',
    });
    expect(store.settings.firstUse).toMatchObject({
      status: 'in_progress',
      weekStart: '2026-07-20',
      periodEnd: '2026-07-24',
      lastStep: 'state_context',
    });
  });

  it('links legacy experiment marks only to their unambiguous period', async () => {
    const legacyExperiment = {
      active: true,
      title: 'Начинать важное действие сразу',
      hypothesis: '',
      targetMetricId: null,
      targetMetric: '',
      targetDirection: 'increase',
      minimumMeaningfulChange: null,
      startDate: '2026-07-20',
      endDate: '2026-07-27',
      conclusion: '',
      decision: null,
    };
    const store = useAppStore();

    await store.importData({
      version: 10,
      exportedAt: '2026-07-22T10:00:00.000Z',
      dailyEntries: [
        { ...emptyDailyEntry('2026-07-21'), experimentId: undefined, experimentCompleted: true },
        { ...emptyDailyEntry('2026-07-19'), experimentId: undefined, experimentCompleted: false },
      ],
      results: [],
      lifeEvents: [],
      weeklyReviews: [],
      monthlyReviews: [],
      settings: { ...structuredClone(defaultSettings), settingsVersion: 13, experiment: legacyExperiment },
    });

    expect(store.settings.experiment.id).toBe('legacy-active-2026-07-20-2026-07-27');
    expect(store.entryByDate('2026-07-21')?.experimentId).toBe(store.settings.experiment.id);
    expect(store.entryByDate('2026-07-19')?.experimentId).toBeNull();
    expect(store.exportData().version).toBe(BACKUP_VERSION);
  });

  it('rejects an unsupported backup before clearing current data', async () => {
    const store = useAppStore();
    await store.saveEntry({
      ...emptyDailyEntry('2026-07-21'),
      importantFact: 'Не удалять',
      updatedAt: '',
    });

    await expect(store.importData({ version: 99 } as unknown as ExportPayload)).rejects.toThrow('Неподдерживаемый формат резервной копии');

    expect(await db.dailyEntries.get('2026-07-21')).toMatchObject({ importantFact: 'Не удалять' });
  });

  it('treats an old backup without settings as an existing user without changing current defaults', async () => {
    const store = useAppStore();
    await store.importData({
      version: 1,
      exportedAt: '2025-02-02T10:00:00.000Z',
      dailyEntries: [],
      results: [],
      weeklyReviews: [],
    });

    expect(store.settings.firstUse.status).toBe('available');
    expect(store.settings.activeDailyBlocks).toEqual(defaultSettings.activeDailyBlocks);
    expect(store.settings.activeLifeAreas).toEqual(defaultSettings.activeLifeAreas);
  });

  it('rejects malformed records before replacing current data', async () => {
    const store = useAppStore();
    await store.saveEntry({
      ...emptyDailyEntry('2026-07-21'),
      importantFact: 'Сохранить при ошибке',
      updatedAt: '',
    });

    await expect(
      store.importData({
        version: 3,
        dailyEntries: [{ date: '2026-02-31' }],
        results: [],
        weeklyReviews: [],
        settings: {},
      }),
    ).rejects.toThrow('Некорректная дата в dailyEntries[0].date');

    expect(await db.dailyEntries.get('2026-07-21')).toMatchObject({ importantFact: 'Сохранить при ошибке' });
  });

  it('rejects duplicate entity keys before replacing current data', async () => {
    const store = useAppStore();
    await store.saveEntry({
      ...emptyDailyEntry('2026-07-21'),
      importantFact: 'Сохранить при конфликте ключей',
      updatedAt: '',
    });

    await expect(
      store.importData(
        validBackup({
          dailyEntries: [emptyDailyEntry('2026-07-20'), emptyDailyEntry('2026-07-20')],
        }),
        { syncCloud: false },
      ),
    ).rejects.toThrow('Повторяющееся поле dailyEntries.date: 2026-07-20');

    expect(await db.dailyEntries.get('2026-07-21')).toMatchObject({ importantFact: 'Сохранить при конфликте ключей' });
  });

  it('normalizes unsafe scalar and enum values without inventing zeroes', async () => {
    const store = useAppStore();
    await store.importData({
      version: 3,
      exportedAt: '2026-07-22T10:00:00.000Z',
      dailyEntries: [
        {
          date: '2026-07-20',
          bedtime: '29:70',
          wakeTime: '07:30',
          sleepMinutes: '480',
          timeInBedMinutes: 2000,
          sleepQuality: 8,
          energy: 0,
          activities: ['walk', 'unknown'],
          specialDay: 'unknown',
          weightKg: 999,
          experimentCompleted: 'yes',
        },
      ],
      results: [{ date: '2026-07-20', area: 'career', title: 'Итог', createdAt: '' }],
      lifeEvents: [{ date: '2026-07-20', type: 'unknown', title: 'Событие', note: '', createdAt: '' }],
      weeklyReviews: [],
      monthlyReviews: [],
      settings: {},
    });

    expect(store.dailyEntries[0]).toMatchObject({
      bedtime: '',
      wakeTime: '07:30',
      sleepMinutes: null,
      timeInBedMinutes: null,
      sleepQuality: null,
      energy: null,
      activities: ['walk'],
      specialDay: null,
      weightKg: null,
      experimentCompleted: null,
    });
    expect(store.lifeEvents[0].type).toBe('other');
  });

  it.each([
    {
      label: 'daily entry dates',
      patch: { dailyEntries: [emptyDailyEntry('2026-07-20'), emptyDailyEntry('2026-07-20')] },
      error: 'Повторяющееся поле dailyEntries.date: 2026-07-20',
    },
    {
      label: 'result ids',
      patch: {
        results: [
          { id: 1, date: '2026-07-20', area: 'career', title: 'Первый' },
          { id: 1, date: '2026-07-21', area: 'career', title: 'Второй' },
        ],
      },
      error: 'Повторяющееся поле results.id: 1',
    },
    {
      label: 'life event ids',
      patch: {
        lifeEvents: [
          { id: 1, date: '2026-07-20', type: 'event', title: 'Первое' },
          { id: 1, date: '2026-07-21', type: 'event', title: 'Второе' },
        ],
      },
      error: 'Повторяющееся поле lifeEvents.id: 1',
    },
    {
      label: 'weekly review keys',
      patch: { weeklyReviews: [emptyWeeklyReview('2026-07-20'), emptyWeeklyReview('2026-07-20')] },
      error: 'Повторяющееся поле weeklyReviews.weekStart: 2026-07-20',
    },
    {
      label: 'monthly review keys',
      patch: { monthlyReviews: [{ monthStart: '2026-07-01' }, { monthStart: '2026-07-01' }] },
      error: 'Повторяющееся поле monthlyReviews.monthStart: 2026-07-01',
    },
  ])('rejects duplicate $label instead of silently keeping the last record', ({ patch, error }) => {
    expect(() => normalizeSnapshot(validBackup(patch))).toThrow(error);
  });

  it.each([
    {
      patch: { weeklyReviews: [emptyWeeklyReview('2026-07-21')] },
      error: 'weeklyReviews[0].weekStart должен быть понедельником',
    },
    {
      patch: { monthlyReviews: [{ monthStart: '2026-07-02' }] },
      error: 'monthlyReviews[0].monthStart должен быть первым днём месяца',
    },
  ])('rejects non-canonical review period keys', ({ patch, error }) => {
    expect(() => normalizeSnapshot(validBackup(patch))).toThrow(error);
  });

  it.each([
    {
      label: 'a reversed active period',
      settings: experimentSettings({ active: true, id: 'active', startDate: '2026-07-22', endDate: '2026-07-20' }),
      error: 'Дата окончания активного эксперимента должна быть не раньше даты начала',
    },
    {
      label: 'the same active and history id',
      settings: experimentSettings({ active: true, id: 'same-id', startDate: '2026-07-20', endDate: '2026-07-21' }, [
        { id: 'same-id', startDate: '2026-07-10', endDate: '2026-07-12' },
      ]),
      error: 'Активный и завершённый эксперимент используют один id: same-id',
    },
    {
      label: 'overlapping active and completed periods',
      settings: experimentSettings({ active: true, id: 'active', startDate: '2026-07-20', endDate: '2026-07-24' }, [
        { id: 'completed', startDate: '2026-07-18', endDate: '2026-07-21' },
      ]),
      error: 'Период активного эксперимента пересекается с завершённым экспериментом',
    },
    {
      label: 'overlapping completed periods',
      settings: experimentSettings(undefined, [
        { id: 'first', startDate: '2026-07-10', endDate: '2026-07-15' },
        { id: 'second', startDate: '2026-07-15', endDate: '2026-07-18' },
      ]),
      error: 'Периоды завершённых экспериментов пересекаются',
    },
    {
      label: 'duplicate raw history ids',
      settings: experimentSettings(undefined, [
        { id: 'duplicate', startDate: '2026-07-10', endDate: '2026-07-12' },
        { id: 'duplicate', startDate: '2026-07-14', endDate: '2026-07-16' },
      ]),
      error: 'Повторяющееся поле settings.experimentHistory.id: duplicate',
    },
    {
      label: 'a reversed completed period',
      settings: experimentSettings(undefined, [{ id: 'reversed', startDate: '2026-07-18', endDate: '2026-07-15' }]),
      error: 'Дата окончания завершённого эксперимента должна быть не раньше даты начала: settings.experimentHistory[0]',
    },
  ])('rejects experiment settings with $label', ({ settings, error }) => {
    expect(() => normalizeSnapshot(validBackup({ settings }))).toThrow(error);
  });

  it('rejects a daily entry linked to an unknown experiment', () => {
    expect(() =>
      normalizeSnapshot(
        validBackup({
          dailyEntries: [{ ...emptyDailyEntry('2026-07-20'), experimentId: 'missing-experiment', experimentCompleted: true }],
        }),
      ),
    ).toThrow('Запись 2026-07-20 ссылается на неизвестный эксперимент: missing-experiment');
  });

  it('rejects a linked daily entry outside its experiment period', () => {
    expect(() =>
      normalizeSnapshot(
        validBackup({
          settings: experimentSettings({ active: true, id: 'active', startDate: '2026-07-20', endDate: '2026-07-24' }),
          dailyEntries: [{ ...emptyDailyEntry('2026-07-25'), experimentId: 'active', experimentCompleted: true }],
        }),
      ),
    ).toThrow('Запись 2026-07-25 находится вне периода эксперимента: active');
  });
});

function validBackup(patch: Record<string, unknown> = {}) {
  return {
    version: BACKUP_VERSION,
    exportedAt: '2026-07-22T10:00:00.000Z',
    dailyEntries: [],
    results: [],
    lifeEvents: [],
    weeklyReviews: [],
    monthlyReviews: [],
    settings: structuredClone(defaultSettings),
    ...patch,
  };
}

function experimentSettings(
  activePatch: Partial<(typeof defaultSettings)['experiment']> = {},
  history: Array<Partial<(typeof defaultSettings)['experiment']> & { id: string; startDate: string; endDate: string }> = [],
) {
  return {
    ...structuredClone(defaultSettings),
    experiment: { ...structuredClone(defaultSettings.experiment), ...activePatch },
    experimentHistory: history.map((record) => ({
      ...structuredClone(defaultSettings.experiment),
      ...record,
      active: undefined,
      title: `Эксперимент ${record.id}`,
      completedAt: `${record.endDate}T20:00:00.000Z`,
    })),
  };
}
