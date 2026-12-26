import { compareCourse, normalizeCourse, type CourseVersion } from '../model/course';
import { defineStore } from 'pinia';
import type { Table } from 'dexie';
import { editorDraftKey, logicalEditorDraftKey, type EditorDraft } from '../model/editorDraft';
import { normalizeSelfReminder, type SelfReminder, type SelfReminderText } from '../model/selfReminder';
import { principlePeers } from '../features/self-reminders/collection';
import { assertJournalVersion } from '../features/journal/version';
import { DailyEntryChangedError } from '../features/daily-entry/model';
import { db, readDeviceDiary } from '../db';
import {
  CloudRevisionConflictError,
  getCloudSyncMeta,
  isCloudSyncConfigured,
  loadCloudSnapshot,
  markCloudSyncConflict,
  markCloudSyncPending,
  markCloudSyncSynced,
  saveCloudSnapshot,
  type CloudSnapshot,
} from '../services/cloudSync';
import { plainCopy } from '../services/plain';
import { CloudOperationCancelledError, type CloudOperationScope } from '../services/cloudOperation';
import { useAuthStore } from './auth';
import {
  defaultSettings,
  normalizeDailyEntry,
  normalizeLifeEvent,
  normalizeMonthlyReview,
  normalizeResult,
  normalizeSettings,
  normalizeWeeklyReview,
  type AppSettings,
  type DailyEntry,
  type DailyEntryDraft,
  type LifeEventRecord,
  type MonthlyReview,
  type ResultRecord,
  type WeeklyReview,
} from '../types';
import { normalizeSnapshot, type ExportPayload } from '../features/backup/snapshot';
import { BACKUP_VERSION } from '../features/backup/version';
import { clearFirstUseFunnel } from '../features/first-use/funnel';
import { experimentEntryLinkError, experimentIntegrityError, linkLegacyExperimentEntries } from '../features/experiments/model';
import { validDate } from '../model/normalization';
import { startOfMonth, startOfWeek } from '../services/dates';
import { loadCloudSyncBase, saveCloudSyncBase } from '../features/sync/base';
import { CloudMergeConflictError, mergeCloudSnapshots } from '../features/sync/merge';
import { serializeLocalData } from '../features/sync/localData';
import { announceCloudSnapshotApplied } from '../features/sync/events';
import { isArchivedReview } from '../features/reviews/periods';
import { assertReviewVersion } from '../features/reviews/version';
import {
  checkStoragePersistence,
  requestStoragePersistence,
  runStorageWrite,
  type StoragePersistenceStatus,
} from '../services/storageProtection';

export type { ExportPayload } from '../features/backup/snapshot';

type CloudSyncStatus = 'disabled' | 'idle' | 'syncing' | 'synced' | 'pending' | 'conflict' | 'error';

export type CloudSyncResult =
  | { status: 'synced'; updatedAt: string }
  | { status: 'pending'; error: string }
  | { status: 'disabled' | 'conflict' | 'queued' | 'cancelled' };

class CloudDataConflictError extends Error {
  constructor(public readonly remote: CloudSnapshot) {
    super('Локальная и облачная версии содержат несовместимые изменения');
    this.name = 'CloudDataConflictError';
  }
}

async function saveSnapshotWithConflictResolution(
  scope: CloudOperationScope,
  initialPayload: ExportPayload,
  importMerged: (base: ExportPayload, remote: CloudSnapshot) => Promise<ExportPayload>,
  saveBase: (snapshot: CloudSnapshot, revision: number) => Promise<void>,
): Promise<CloudSnapshot> {
  const { userId, assertCurrent } = scope;
  let payload = initialPayload;
  let expectedRevision = userId ? getCloudSyncMeta(userId).lastCloudRevision : 0;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      assertCurrent();
      const saved = await saveCloudSnapshot(payload, expectedRevision, scope);
      assertCurrent();
      await saveBase(saved, saved.revision ?? expectedRevision + 1);
      assertCurrent();
      return saved;
    } catch (error) {
      assertCurrent();
      const canResolveConflict = error instanceof CloudRevisionConflictError && userId && attempt < 2;
      if (!canResolveConflict) {
        throw error;
      }
      const remote = await loadCloudSnapshot(scope);
      assertCurrent();
      if (!remote) {
        expectedRevision = 0;
        continue;
      }
      const base = await loadCloudSyncBase(userId);
      assertCurrent();
      if (!base) {
        throw new CloudDataConflictError(remote);
      }
      try {
        payload = await importMerged(base.snapshot, remote);
      } catch (mergeError) {
        if (mergeError instanceof CloudMergeConflictError) {
          throw new CloudDataConflictError(remote);
        }
        throw mergeError;
      }
      assertCurrent();
      expectedRevision = remote.revision ?? 1;
    }
  }
  throw new Error('Не удалось сохранить облачную копию после повторных попыток');
}

async function writeWithDraft<T>(scope: CloudOperationScope, table: Table, write: () => Promise<T>, key?: string): Promise<T> {
  return runStorageWrite(() =>
    db.transaction('rw', [table, db.editorDrafts], async () => {
      const result = await write();
      if (key) {
        await db.editorDrafts.delete(key);
      }
      scope.assertCurrent();
      return result;
    }),
  );
}

export const useAppStore = defineStore('app', {
  state: () => ({
    loaded: false,
    loadError: '',
    cloudSyncStatus: (isCloudSyncConfigured() ? 'idle' : 'disabled') as CloudSyncStatus,
    cloudSyncMessage: '',
    cloudSyncUpdatedAt: '',
    cloudSyncError: '',
    cloudSyncQueued: false,
    localDataGeneration: 0,
    cloudConflictSnapshot: null as CloudSnapshot | null,
    storagePersistenceStatus: 'unknown' as StoragePersistenceStatus,
    storagePersistenceRequested: false,
    storagePersistenceRevision: 0,
    dailyEntries: [] as DailyEntry[],
    dailyEntryDrafts: [] as DailyEntryDraft[],
    editorDrafts: [] as EditorDraft[],
    editorDraftGeneration: 0,
    results: [] as ResultRecord[],
    lifeEvents: [] as LifeEventRecord[],
    courses: [] as CourseVersion[],
    selfReminders: [] as SelfReminder[],
    weeklyReviews: [] as WeeklyReview[],
    monthlyReviews: [] as MonthlyReview[],
    settings: structuredClone(defaultSettings) as AppSettings,
  }),
  getters: {
    editorDraftByKey: (state) => (key: string) => state.editorDrafts.find((draft) => draft.key === key),
    entryByDate: (state) => (date: string) => state.dailyEntries.find((entry) => entry.date === date),
    draftByDate: (state) => (date: string) => state.dailyEntryDrafts.find((draft) => draft.date === date),
    reviewByWeek: (state) => (weekStart: string) => state.weeklyReviews.find((review) => review.weekStart === weekStart),
    reviewByMonth: (state) => (monthStart: string) => state.monthlyReviews.find((review) => review.monthStart === monthStart),
  },
  actions: {
    createCloudOperationScope(): CloudOperationScope {
      const userId = useAuthStore().session?.user.id;
      const generation = this.localDataGeneration;
      return {
        userId,
        assertCurrent: () => {
          if (generation !== this.localDataGeneration || userId !== useAuthStore().session?.user.id) {
            throw new CloudOperationCancelledError();
          }
        },
      };
    },
    async load(): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, () => this.loadLocalData(scope));
    },
    async loadLocalData(scope: CloudOperationScope) {
      this.loadError = '';
      try {
        const [results, lifeEvents, courses, selfReminders, weeklyReviews, monthlyReviews] = await Promise.all([
          db.results.toArray(),
          db.lifeEvents.toArray(),
          db.courses.toArray(),
          db.selfReminders.toArray(),
          db.weeklyReviews.toArray(),
          db.monthlyReviews.toArray(),
        ]);
        const { linkedEntries, linkedDrafts, activeSettings, editorDrafts } = await runStorageWrite(() =>
          db.transaction('rw', [db.dailyEntries, db.dailyEntryDrafts, db.settings, db.editorDrafts], async () => {
            scope.assertCurrent();
            const [dailyEntries, dailyEntryDrafts, settings, draftRows] = await Promise.all([
              db.dailyEntries.toArray(),
              db.dailyEntryDrafts.toArray(),
              db.settings.get('main'),
              db.editorDrafts.toArray(),
            ]);
            const activeSettings = normalizeSettings(settings);
            const linkedEntries = linkLegacyExperimentEntries(dailyEntries.map(normalizeDailyEntry), activeSettings);
            const linkedDrafts = dailyEntryDrafts.map((draft) => {
              const [entry] = linkLegacyExperimentEntries([normalizeDailyEntry(draft.entry)], activeSettings);
              const linkedEntry = entry!;
              return {
                ...draft,
                entry: experimentEntryLinkError([linkedEntry], activeSettings) ? { ...linkedEntry, experimentId: null } : linkedEntry,
              };
            });
            const keys = new Set(draftRows.map((draft) => draft.key));
            const editorDrafts = [];
            for (const draft of draftRows) {
              const logicalKey = logicalEditorDraftKey(draft.key);
              const scopedKey = editorDraftKey(logicalKey);
              if (draft.key === logicalKey && scopedKey !== logicalKey && !keys.has(scopedKey)) {
                const scopedDraft = { ...draft, key: scopedKey };
                await db.editorDrafts.add(scopedDraft);
                await db.editorDrafts.delete(draft.key);
                editorDrafts.push(scopedDraft);
              } else {
                editorDrafts.push(draft);
              }
            }
            // Normalization and legacy linking preserve row order. Compare the same JSON shape as plainCopy.
            const changedDays = linkedEntries.filter((entry, i) => JSON.stringify(entry) !== JSON.stringify(dailyEntries[i]));
            await Promise.all([
              changedDays.length ? db.dailyEntries.bulkPut(plainCopy(changedDays)) : Promise.resolve(),
              linkedDrafts.length ? db.dailyEntryDrafts.bulkPut(plainCopy(linkedDrafts)) : Promise.resolve(),
              db.settings.put(plainCopy(activeSettings)),
            ]);
            scope.assertCurrent();
            return { linkedEntries, linkedDrafts, activeSettings, editorDrafts };
          }),
        );
        scope.assertCurrent();
        this.dailyEntries = linkedEntries;
        this.dailyEntryDrafts = linkedDrafts;
        this.editorDrafts = editorDrafts;
        this.results = results.map((result) => normalizeResult(result)).sort((a, b) => b.date.localeCompare(a.date));
        this.lifeEvents = lifeEvents.map((event) => normalizeLifeEvent(event)).sort((a, b) => b.date.localeCompare(a.date));
        this.courses = courses.map(normalizeCourse).sort(compareCourse);
        this.selfReminders = selfReminders.map(normalizeSelfReminder);
        this.weeklyReviews = weeklyReviews.map((review) => normalizeWeeklyReview(review));
        this.monthlyReviews = monthlyReviews.map((review) => normalizeMonthlyReview(review));
        this.settings = activeSettings;
        void this.checkLocalStoragePersistence();
      } catch (error) {
        scope.assertCurrent();
        this.loadError = error instanceof Error ? error.message : 'Не удалось открыть локальное хранилище';
        throw error;
      } finally {
        scope.assertCurrent();
        this.loaded = true;
      }
    },
    async saveEntry(entry: DailyEntry, expectedVersion?: string | null): Promise<DailyEntry> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (!validDate(entry.date)) {
          throw new Error('Укажите корректную дату записи');
        }
        const saved = await runStorageWrite(() =>
          db.transaction('rw', [db.dailyEntries, db.dailyEntryDrafts], async () => {
            const current = await db.dailyEntries.get(entry.date);
            if (expectedVersion !== undefined && (current?.updatedAt ?? null) !== expectedVersion) {
              throw new DailyEntryChangedError(current ? normalizeDailyEntry(current) : null);
            }
            const currentTime = Date.parse(current?.updatedAt ?? '');
            const updatedAt = new Date(Math.max(Date.now(), Number.isFinite(currentTime) ? currentTime + 1 : 0)).toISOString();
            const saved = plainCopy(normalizeDailyEntry({ ...entry, updatedAt }));
            const entryLinkError = experimentEntryLinkError([saved], this.settings);
            if (entryLinkError) {
              throw new Error(entryLinkError);
            }
            await db.dailyEntries.put(saved);
            await db.dailyEntryDrafts.delete(saved.date);
            scope.assertCurrent();
            return saved;
          }),
        );
        scope.assertCurrent();
        const index = this.dailyEntries.findIndex((item) => item.date === saved.date);
        if (index >= 0) {
          this.dailyEntries[index] = saved;
        } else {
          this.dailyEntries.push(saved);
        }
        scope.assertCurrent();
        this.dailyEntryDrafts = this.dailyEntryDrafts.filter((draft) => draft.date !== saved.date);
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
        return saved;
      });
    },
    async saveDailyEntryDraft(entry: DailyEntry): Promise<DailyEntryDraft> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (!validDate(entry.date)) {
          throw new Error('Укажите корректную дату черновика');
        }
        const normalizedEntry = plainCopy(normalizeDailyEntry(entry));
        const entryLinkError = experimentEntryLinkError([normalizedEntry], this.settings);
        if (entryLinkError) {
          throw new Error(entryLinkError);
        }
        const draft: DailyEntryDraft = {
          date: normalizedEntry.date,
          entry: normalizedEntry,
          updatedAt: new Date().toISOString(),
        };
        await runStorageWrite(() => db.dailyEntryDrafts.put(draft));
        scope.assertCurrent();
        const index = this.dailyEntryDrafts.findIndex((item) => item.date === draft.date);
        if (index >= 0) {
          this.dailyEntryDrafts[index] = draft;
        } else {
          this.dailyEntryDrafts.push(draft);
        }
        return draft;
      });
    },
    async removeDailyEntryDraft(date: string): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        await runStorageWrite(() => db.dailyEntryDrafts.delete(date));
        scope.assertCurrent();
        this.dailyEntryDrafts = this.dailyEntryDrafts.filter((draft) => draft.date !== date);
      });
    },
    async saveEditorDraft(draft: EditorDraft, generation?: number): Promise<void> {
      const expectedGeneration = generation ?? this.editorDraftGeneration;
      const scope = this.createCloudOperationScope();
      const copy = plainCopy(draft);
      const assertCurrent = () => {
        scope.assertCurrent();
        if (expectedGeneration !== this.editorDraftGeneration) {
          throw new CloudOperationCancelledError();
        }
      };
      return serializeLocalData(this, assertCurrent, async () => {
        await runStorageWrite(() =>
          db.transaction('rw', db.editorDrafts, async () => {
            await db.editorDrafts.put(copy);
            assertCurrent();
          }),
        );
        assertCurrent();
        this.editorDrafts = [...this.editorDrafts.filter((item) => item.key !== copy.key), copy];
      });
    },
    forgetEditorDraft(key?: string) {
      if (key) {
        this.editorDrafts = this.editorDrafts.filter((item) => item.key !== key);
      }
    },
    async removeEditorDraft(key: string): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        await runStorageWrite(() =>
          db.transaction('rw', db.editorDrafts, async () => {
            await db.editorDrafts.delete(key);
            scope.assertCurrent();
          }),
        );
        scope.assertCurrent();
        this.forgetEditorDraft(key);
      });
    },
    async addResult(result: Omit<ResultRecord, 'id' | 'createdAt'>, draftKey?: string): Promise<number | undefined> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (!validDate(result.date)) {
          throw new Error('Укажите корректную дату итога');
        }
        const record: ResultRecord = plainCopy(
          normalizeResult({
            ...result,
            createdAt: new Date().toISOString(),
          }),
        );
        const id = await writeWithDraft(scope, db.results, () => db.results.add(record), draftKey);
        scope.assertCurrent();
        this.forgetEditorDraft(draftKey);
        this.results.unshift({ ...record, id });
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
        return id;
      });
    },
    async updateResult(result: ResultRecord, expected?: ResultRecord | null, draftKey?: string): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (result.id === undefined) {
          return;
        }
        if (!validDate(result.date)) {
          throw new Error('Укажите корректную дату итога');
        }
        const record = plainCopy(normalizeResult(result));
        await writeWithDraft(
          scope,
          db.results,
          async () => {
            assertJournalVersion(await db.results.get(record.id!), expected);
            return db.results.put(record);
          },
          draftKey,
        );
        scope.assertCurrent();
        this.forgetEditorDraft(draftKey);
        const index = this.results.findIndex((item) => item.id === record.id);
        if (index >= 0) {
          this.results[index] = record;
        } else {
          this.results.push(record);
        }
        this.results.sort((a, b) => b.date.localeCompare(a.date));
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
      });
    },
    async removeResult(id: number, expected?: ResultRecord): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        await writeWithDraft(scope, db.results, async () => {
          assertJournalVersion(await db.results.get(id), expected);
          await db.results.delete(id);
        });
        scope.assertCurrent();
        this.results = this.results.filter((result) => result.id !== id);
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
      });
    },
    async addLifeEvent(event: Omit<LifeEventRecord, 'id' | 'createdAt'>, draftKey?: string): Promise<number | undefined> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (!validDate(event.date)) {
          throw new Error('Укажите корректную дату события');
        }
        const record: LifeEventRecord = plainCopy(
          normalizeLifeEvent({
            ...event,
            createdAt: new Date().toISOString(),
          }),
        );
        const id = await writeWithDraft(scope, db.lifeEvents, () => db.lifeEvents.add(record), draftKey);
        scope.assertCurrent();
        this.forgetEditorDraft(draftKey);
        this.lifeEvents.unshift({ ...record, id });
        this.lifeEvents.sort((a, b) => b.date.localeCompare(a.date));
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
        return id;
      });
    },
    async updateLifeEvent(event: LifeEventRecord, expected?: LifeEventRecord | null, draftKey?: string): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (event.id === undefined) {
          return;
        }
        if (!validDate(event.date)) {
          throw new Error('Укажите корректную дату события');
        }
        const record = plainCopy(normalizeLifeEvent(event));
        await writeWithDraft(
          scope,
          db.lifeEvents,
          async () => {
            assertJournalVersion(await db.lifeEvents.get(record.id!), expected);
            return db.lifeEvents.put(record);
          },
          draftKey,
        );
        scope.assertCurrent();
        this.forgetEditorDraft(draftKey);
        const index = this.lifeEvents.findIndex((item) => item.id === record.id);
        if (index >= 0) {
          this.lifeEvents[index] = record;
        } else {
          this.lifeEvents.push(record);
        }
        this.lifeEvents.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
      });
    },
    async removeLifeEvent(id: number, expected?: LifeEventRecord): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        await writeWithDraft(scope, db.lifeEvents, async () => {
          assertJournalVersion(await db.lifeEvents.get(id), expected);
          await db.lifeEvents.delete(id);
        });
        scope.assertCurrent();
        this.lifeEvents = this.lifeEvents.filter((event) => event.id !== id);
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
      });
    },
    async saveCourse(input: CourseVersion, expected: CourseVersion | null, draftKey: string) {
      const scope = this.createCloudOperationScope();
      const version = normalizeCourse(input);
      return serializeLocalData(this, scope.assertCurrent, async () => {
        const versions = await writeWithDraft(
          scope,
          db.courses,
          async () => {
            const rows = (await db.courses.toArray()).sort(compareCourse);
            const correction = expected?.id === version.id;
            const current = correction ? rows.find((row) => row.id === version.id) : rows.at(-1);
            if (JSON.stringify(current ? normalizeCourse(current) : null) !== JSON.stringify(expected ? normalizeCourse(expected) : null)) {
              throw new Error('Ориентиры уже изменились. Ваш текст остался в черновике.');
            }
            if (correction) {
              await db.courses.put(version);
            } else {
              await db.courses.add(version);
            }
            return (await db.courses.toArray()).sort(compareCourse);
          },
          draftKey,
        );
        scope.assertCurrent();
        this.forgetEditorDraft(draftKey);
        this.courses = versions;
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
      });
    },
    async renamePrincipleSection(section: string, name: string) {
      const target = name.trim();
      if (!section || section === target) {
        return;
      }
      const members = (rows: SelfReminder[]) =>
        rows
          .filter((item) => item.section === section || (target && item.section === target))
          .map(normalizeSelfReminder)
          .sort((a, b) => a.id.localeCompare(b.id));
      const expected = members(this.selfReminders);
      if (target && expected.some((item) => item.section === target)) {
        throw new Error('Раздел с таким названием уже есть');
      }
      const scope = this.createCloudOperationScope();
      await serializeLocalData(this, scope.assertCurrent, async () => {
        const updated = await writeWithDraft(scope, db.selfReminders, async () => {
          const all = (await db.selfReminders.toArray()).map(normalizeSelfReminder);
          assertJournalVersion(members(all), expected);
          const changed = expected.map((item) => normalizeSelfReminder({ ...item, section: target }));
          await db.selfReminders.bulkPut(changed);
          return [...all.filter((item) => item.section !== section), ...changed];
        });
        scope.assertCurrent();
        this.selfReminders = updated;
        void this.syncCloudSnapshot();
      });
    },
    async movePrinciple(source: SelfReminder, step: -1 | 1) {
      const expected = principlePeers(this.selfReminders, !!source.pinned, source.section);
      const index = expected.findIndex((item) => item.id === source.id);
      if (index < 0 || !expected[index + step]) {
        return;
      }
      const scope = this.createCloudOperationScope();
      await serializeLocalData(this, scope.assertCurrent, async () => {
        const updated = await writeWithDraft(scope, db.selfReminders, async () => {
          const all = (await db.selfReminders.toArray()).map(normalizeSelfReminder);
          const peers = principlePeers(all, !!source.pinned, source.section);
          assertJournalVersion(peers, expected.map(normalizeSelfReminder));
          peers.splice(index + step, 0, ...peers.splice(index, 1));
          const changed = peers.filter((item, order) => item.order !== order);
          peers.forEach((item, order) => {
            item.order = order;
          });
          await db.selfReminders.bulkPut(changed);
          return all;
        });
        scope.assertCurrent();
        this.selfReminders = updated;
        void this.syncCloudSnapshot();
      });
    },
    async saveSelfReminder(input: SelfReminderText, expected: SelfReminder | null, draftKey?: string): Promise<SelfReminder> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        const reminder = normalizeSelfReminder({
          ...expected,
          ...input,
          id: expected?.id ?? crypto.randomUUID(),
          createdAt: expected?.createdAt ?? new Date().toISOString(),
        });
        await writeWithDraft(
          scope,
          db.selfReminders,
          async () => {
            const current = await db.selfReminders.get(reminder.id);
            assertJournalVersion(current && normalizeSelfReminder(current), expected && normalizeSelfReminder(expected));
            await db.selfReminders.put(reminder);
          },
          draftKey,
        );
        scope.assertCurrent();
        this.forgetEditorDraft(draftKey);
        this.selfReminders = [...this.selfReminders.filter((item) => item.id !== reminder.id), reminder];
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
        return reminder;
      });
    },
    async importSelfReminders(items: readonly SelfReminder[], previewScope?: CloudOperationScope) {
      const scope = previewScope ?? this.createCloudOperationScope();
      const prepared = items.map(normalizeSelfReminder);
      return serializeLocalData(this, scope.assertCurrent, async () => {
        const { added, reminders } = await runStorageWrite(() =>
          db.transaction('rw', db.selfReminders, async () => {
            const existing = new Set(await db.selfReminders.toCollection().primaryKeys());
            const additions = prepared.filter((item) => !existing.has(item.id));
            scope.assertCurrent();
            if (additions.length) {
              await db.selfReminders.bulkAdd(additions);
            }
            const reminders = (await db.selfReminders.toArray()).map(normalizeSelfReminder);
            scope.assertCurrent();
            return { added: additions.length, reminders };
          }),
        );
        scope.assertCurrent();
        this.selfReminders = reminders;
        if (added) {
          void this.requestLocalStoragePersistence();
          void this.syncCloudSnapshot();
        }
        return { added, existing: prepared.length - added };
      });
    },
    async removeSelfReminder(expected: SelfReminder): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        await writeWithDraft(scope, db.selfReminders, async () => {
          const current = await db.selfReminders.get(expected.id);
          assertJournalVersion(current && normalizeSelfReminder(current), normalizeSelfReminder(expected));
          await db.selfReminders.delete(expected.id);
        });
        scope.assertCurrent();
        this.selfReminders = this.selfReminders.filter((item) => item.id !== expected.id);
        void this.syncCloudSnapshot();
      });
    },
    async saveReview(review: WeeklyReview, expected?: WeeklyReview | null, draftKey?: string): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (!validDate(review.weekStart) || startOfWeek(review.weekStart) !== review.weekStart) {
          throw new Error('Начало недельного обзора должно быть понедельником');
        }
        if (isArchivedReview('week', review.weekStart)) {
          throw new Error('Этот период доступен только для чтения');
        }
        const plainReview = plainCopy(
          normalizeWeeklyReview({
            ...review,
            updatedAt: new Date().toISOString(),
          }),
        );
        await writeWithDraft(
          scope,
          db.weeklyReviews,
          async () => {
            assertReviewVersion(await db.weeklyReviews.get(review.weekStart), expected);
            return db.weeklyReviews.put(plainReview);
          },
          draftKey,
        );
        scope.assertCurrent();
        this.forgetEditorDraft(draftKey);
        const index = this.weeklyReviews.findIndex((item) => item.weekStart === review.weekStart);
        if (index >= 0) {
          this.weeklyReviews[index] = plainReview;
        } else {
          this.weeklyReviews.push(plainReview);
        }
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
      });
    },
    async saveMonthlyReview(review: MonthlyReview, expected?: MonthlyReview | null, draftKey?: string): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (!validDate(review.monthStart) || startOfMonth(review.monthStart) !== review.monthStart) {
          throw new Error('Начало месячного обзора должно быть первым днём месяца');
        }
        if (isArchivedReview('month', review.monthStart)) {
          throw new Error('Этот период доступен только для чтения');
        }
        const plainReview = plainCopy(
          normalizeMonthlyReview({
            ...review,
            updatedAt: new Date().toISOString(),
          }),
        );
        await writeWithDraft(
          scope,
          db.monthlyReviews,
          async () => {
            assertReviewVersion(await db.monthlyReviews.get(review.monthStart), expected);
            return db.monthlyReviews.put(plainReview);
          },
          draftKey,
        );
        scope.assertCurrent();
        this.forgetEditorDraft(draftKey);
        const index = this.monthlyReviews.findIndex((item) => item.monthStart === review.monthStart);
        if (index >= 0) {
          this.monthlyReviews[index] = plainReview;
        } else {
          this.monthlyReviews.push(plainReview);
        }
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
      });
    },
    async saveSettings(
      input: AppSettings | ((current: AppSettings) => AppSettings),
      fields?: readonly (keyof AppSettings)[],
    ): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        const settings = typeof input === 'function' ? input(this.settings) : input;
        const next = fields ? { ...this.settings, ...Object.fromEntries(fields.map((field) => [field, settings[field]])) } : settings;
        const integrityError = experimentIntegrityError(next);
        if (integrityError) {
          throw new Error(integrityError);
        }
        const normalized = plainCopy(normalizeSettings(next));
        const entryLinkError = experimentEntryLinkError(this.dailyEntries, normalized);
        if (entryLinkError) {
          throw new Error(entryLinkError);
        }
        await runStorageWrite(() => db.settings.put(normalized));
        scope.assertCurrent();
        this.settings = normalized;
        void this.requestLocalStoragePersistence();
        void this.syncCloudSnapshot();
      });
    },
    exportData(): ExportPayload {
      return plainCopy({
        version: BACKUP_VERSION,
        exportedAt: new Date().toISOString(),
        dailyEntries: this.dailyEntries,
        results: this.results,
        lifeEvents: this.lifeEvents,
        courses: this.courses,
        selfReminders: this.selfReminders,
        weeklyReviews: this.weeklyReviews,
        monthlyReviews: this.monthlyReviews,
        settings: this.settings,
      });
    },
    async importData(
      payload: unknown,
      options: { syncCloud?: boolean; preserveDailyDrafts?: boolean; scope?: CloudOperationScope } = {},
    ): Promise<void> {
      const scope = options.scope ?? this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, () => this.importLocalData(payload, options, scope));
    },
    async mergeCloudSnapshot(base: ExportPayload, remote: CloudSnapshot, scope: CloudOperationScope): Promise<ExportPayload> {
      return serializeLocalData(this, scope.assertCurrent, async () => {
        const payload = mergeCloudSnapshots(base, this.exportData(), remote.payload);
        await this.importLocalData(payload, { syncCloud: false, preserveDailyDrafts: true }, scope);
        scope.assertCurrent();
        announceCloudSnapshotApplied();
        return plainCopy(this.exportData());
      });
    },
    async saveSyncBase(scope: CloudOperationScope, snapshot: CloudSnapshot, revision: number): Promise<void> {
      return serializeLocalData(this, scope.assertCurrent, async () => {
        if (scope.userId) {
          await saveCloudSyncBase(scope.userId, revision, snapshot.payload);
          scope.assertCurrent();
        }
      });
    },
    async transferSource(scope: CloudOperationScope) {
      scope.assertCurrent();
      if (!scope.userId || import.meta.env.VITE_ENABLE_DIARY_PROTECTION !== 'true') {
        throw new Error('Для копирования нужен аккаунт с поддержкой шифрования.');
      }
      const source = await readDeviceDiary();
      scope.assertCurrent();
      if (!source.settings) {
        throw new Error('Дневник на устройстве ещё не открыт.');
      }
      return normalizeSnapshot({ ...source, version: BACKUP_VERSION, exportedAt: new Date().toISOString() });
    },
    async assertTransferTarget(scope: CloudOperationScope) {
      scope.assertCurrent();
      const others = db.tables.filter((table) => table.name !== 'settings' && table.name !== 'cloudSyncBases');
      const counts = await Promise.all(others.map((table) => table.count()));
      const settings = await db.settings.get('main');
      scope.assertCurrent();
      if (
        !scope.userId ||
        localStorage.getItem('trajectory:local-owner-id') !== scope.userId ||
        counts.some(Boolean) ||
        JSON.stringify(normalizeSettings(settings)) !== JSON.stringify(defaultSettings)
      ) {
        throw new Error('Аккаунт изменился или в нём уже есть данные. Оба дневника сохранены отдельно.');
      }
    },
    async importLocalData(
      payload: unknown,
      options: { syncCloud?: boolean; preserveDailyDrafts?: boolean; requireEmpty?: boolean },
      scope: CloudOperationScope,
    ) {
      const prepared = normalizeSnapshot(payload);
      await runStorageWrite(() =>
        db.transaction(
          'rw',
          [
            db.dailyEntries,
            db.dailyEntryDrafts,
            db.editorDrafts,
            db.results,
            db.lifeEvents,
            db.courses,
            db.selfReminders,
            db.weeklyReviews,
            db.monthlyReviews,
            db.settings,
          ],
          async () => {
            if (options.requireEmpty) {
              await this.assertTransferTarget(scope);
            } else {
              await Promise.all([
                db.dailyEntries.clear(),
                options.preserveDailyDrafts ? Promise.resolve() : db.dailyEntryDrafts.clear(),
                options.preserveDailyDrafts ? Promise.resolve() : db.editorDrafts.clear(),
                db.results.clear(),
                db.lifeEvents.clear(),
                db.courses.clear(),
                db.selfReminders.clear(),
                db.weeklyReviews.clear(),
                db.monthlyReviews.clear(),
                db.settings.clear(),
              ]);
            }
            await db.dailyEntries.bulkPut(prepared.dailyEntries);
            await db.results.bulkPut(prepared.results);
            await db.lifeEvents.bulkPut(prepared.lifeEvents ?? []);
            await db.courses.bulkPut(prepared.courses ?? []);
            await db.selfReminders.bulkPut(prepared.selfReminders ?? []);
            await db.weeklyReviews.bulkPut(prepared.weeklyReviews);
            await db.monthlyReviews.bulkPut(prepared.monthlyReviews ?? []);
            await db.settings.put(plainCopy(prepared.settings));
            scope.assertCurrent();
          },
        ),
      );
      scope.assertCurrent();
      if (!options.preserveDailyDrafts) {
        this.editorDraftGeneration += 1;
      }
      await this.loadLocalData(scope);
      void this.requestLocalStoragePersistence();
      if (options.syncCloud) {
        void this.syncCloudSnapshot({ force: true });
      }
    },
    async clearAll(options: { syncCloud?: boolean } = { syncCloud: true }): Promise<void> {
      const scope = this.createCloudOperationScope();
      return serializeLocalData(this, scope.assertCurrent, async () => {
        await runStorageWrite(() =>
          db.transaction(
            'rw',
            [
              db.dailyEntries,
              db.dailyEntryDrafts,
              db.editorDrafts,
              db.results,
              db.lifeEvents,
              db.courses,
              db.selfReminders,
              db.weeklyReviews,
              db.monthlyReviews,
              db.settings,
              db.cloudSyncBases,
            ],
            async () => {
              await Promise.all([
                db.dailyEntries.clear(),
                db.dailyEntryDrafts.clear(),
                db.editorDrafts.clear(),
                db.results.clear(),
                db.lifeEvents.clear(),
                db.courses.clear(),
                db.selfReminders.clear(),
                db.weeklyReviews.clear(),
                db.monthlyReviews.clear(),
                db.settings.clear(),
                options.syncCloud ? Promise.resolve() : db.cloudSyncBases.clear(),
              ]);
            },
          ),
        );
        scope.assertCurrent();
        this.editorDraftGeneration += 1;
        this.dailyEntries = [];
        scope.assertCurrent();
        this.dailyEntryDrafts = [];
        this.editorDrafts = [];
        scope.assertCurrent();
        this.results = [];
        scope.assertCurrent();
        this.lifeEvents = [];
        this.courses = [];
        this.selfReminders = [];
        this.weeklyReviews = [];
        this.monthlyReviews = [];
        scope.assertCurrent();
        this.settings = structuredClone(defaultSettings);
        clearFirstUseFunnel();
        await runStorageWrite(() => db.settings.put(plainCopy(this.settings)));
        scope.assertCurrent();
        if (options.syncCloud) {
          void this.syncCloudSnapshot({ force: true });
        }
      });
    },
    setCloudSyncState(status: CloudSyncStatus, message = '', details: { updatedAt?: string; error?: string } = {}) {
      this.cloudSyncStatus = isCloudSyncConfigured() ? status : 'disabled';
      this.cloudSyncMessage = message;
      this.cloudSyncUpdatedAt = details.updatedAt ?? this.cloudSyncUpdatedAt;
      this.cloudSyncError = details.error ?? '';
    },
    holdCloudConflict(snapshot: CloudSnapshot) {
      this.cloudConflictSnapshot = plainCopy(snapshot);
      this.setCloudSyncState(
        'conflict',
        'Локальная и облачная версии изменены по-разному. Автоматическая запись остановлена; обе версии сохранены.',
      );
    },
    async resolveCloudConflict(choice: 'local' | 'cloud') {
      const scope = this.createCloudOperationScope();
      const { userId } = scope;
      const conflict = this.cloudConflictSnapshot;
      if (!userId || !conflict || conflict.userId !== userId) {
        throw new Error('Не удалось открыть обе версии данных');
      }

      this.setCloudSyncState('syncing', 'Применяю выбранную версию…');
      try {
        let updatedAt = conflict.updatedAt;
        if (choice === 'cloud') {
          await this.importData(conflict.payload, { syncCloud: false, preserveDailyDrafts: true, scope });
          await this.saveSyncBase(scope, conflict, conflict.revision ?? 1);
          scope.assertCurrent();
          markCloudSyncSynced(userId, conflict.updatedAt, conflict.revision ?? 1);
        } else {
          const saved = await saveCloudSnapshot(this.exportData(), conflict.revision ?? 1, scope);
          await this.saveSyncBase(scope, saved, saved.revision ?? (conflict.revision ?? 1) + 1);
          scope.assertCurrent();
          updatedAt = saved.updatedAt;
        }
        this.cloudConflictSnapshot = null;
        this.setCloudSyncState('synced', `Облако синхронизировано: ${new Date(updatedAt).toLocaleString('ru-RU')}`, { updatedAt });
        if (this.cloudSyncQueued) {
          return this.syncCloudSnapshot();
        }
        if (choice === 'cloud') {
          announceCloudSnapshotApplied();
        }
        return { status: 'synced', updatedAt } as CloudSyncResult;
      } catch (error) {
        if (error instanceof CloudOperationCancelledError) {
          return { status: 'cancelled' } as CloudSyncResult;
        }
        scope.assertCurrent();
        if (error instanceof CloudRevisionConflictError) {
          const latest = await loadCloudSnapshot(scope);
          scope.assertCurrent();
          if (latest) {
            markCloudSyncConflict(userId, latest.updatedAt, latest.revision ?? 1);
            this.holdCloudConflict(latest);
            return { status: 'conflict' } as CloudSyncResult;
          }
        }
        const message = error instanceof Error ? error.message : 'Не удалось применить выбранную версию';
        this.setCloudSyncState('conflict', 'Обе версии сохранены. Попробуйте выбрать вариант ещё раз после восстановления сети.', {
          error: message,
        });
        throw error;
      }
    },
    async checkLocalStoragePersistence() {
      const revision = ++this.storagePersistenceRevision;
      this.storagePersistenceStatus = 'checking';
      const status = await checkStoragePersistence();
      if (revision === this.storagePersistenceRevision) {
        this.storagePersistenceStatus = status;
      }
      return status;
    },
    async requestLocalStoragePersistence() {
      if (this.storagePersistenceRequested || this.storagePersistenceStatus === 'persisted') {
        return this.storagePersistenceStatus;
      }
      this.storagePersistenceRequested = true;
      const revision = ++this.storagePersistenceRevision;
      this.storagePersistenceStatus = 'checking';
      const status = await requestStoragePersistence();
      if (revision === this.storagePersistenceRevision) {
        this.storagePersistenceStatus = status;
      }
      return status;
    },
    async syncCloudSnapshot(options: { force?: boolean } = {}) {
      void options;
      if (!isCloudSyncConfigured()) {
        this.setCloudSyncState('disabled');
        return { status: 'disabled' } as CloudSyncResult;
      }

      const scope = this.createCloudOperationScope();
      const { userId } = scope;
      if (this.cloudSyncStatus === 'syncing') {
        this.cloudSyncQueued = true;
        return { status: 'queued' } as CloudSyncResult;
      }
      if (userId && (this.cloudConflictSnapshot || getCloudSyncMeta(userId).conflict)) {
        this.setCloudSyncState(
          'conflict',
          'Локальная и облачная версии изменены по-разному. Автоматическая запись остановлена до явного выбора.',
        );
        return { status: 'conflict' } as CloudSyncResult;
      }

      if (userId) {
        markCloudSyncPending(userId, 'Локальные изменения ожидают синхронизации');
      }
      this.setCloudSyncState('syncing', 'Сохраняю облачную копию…');
      let updatedAt: string;
      do {
        this.cloudSyncQueued = false;
        try {
          const saved = await saveSnapshotWithConflictResolution(
            scope,
            this.exportData(),
            (base, remote) => this.mergeCloudSnapshot(base, remote, scope),
            (snapshot, revision) => this.saveSyncBase(scope, snapshot, revision),
          );
          scope.assertCurrent();
          updatedAt = saved.updatedAt;
        } catch (error) {
          if (error instanceof CloudOperationCancelledError) {
            return { status: 'cancelled' } as CloudSyncResult;
          }
          scope.assertCurrent();
          if (error instanceof CloudDataConflictError && userId) {
            markCloudSyncConflict(userId, error.remote.updatedAt, error.remote.revision ?? 1);
            this.holdCloudConflict(error.remote);
            return { status: 'conflict' } as CloudSyncResult;
          }
          const message = error instanceof Error ? error.message : 'Не удалось сохранить облачную копию';
          if (userId) {
            markCloudSyncPending(userId, message);
          }
          this.setCloudSyncState('pending', 'Изменения сохранены локально. Облако обновится после повторной синхронизации.', {
            error: message,
          });
          return { status: 'pending', error: message } as CloudSyncResult;
        }
      } while (this.cloudSyncQueued);
      this.setCloudSyncState('synced', `Облако обновлено: ${new Date(updatedAt).toLocaleString('ru-RU')}`, { updatedAt });
      return { status: 'synced', updatedAt } as CloudSyncResult;
    },
    unload() {
      this.localDataGeneration += 1;
      this.loaded = false;
      this.loadError = '';
      this.cloudSyncStatus = isCloudSyncConfigured() ? 'idle' : 'disabled';
      this.cloudSyncMessage = '';
      this.cloudSyncUpdatedAt = '';
      this.cloudSyncError = '';
      this.cloudSyncQueued = false;
      this.cloudConflictSnapshot = null;
      this.storagePersistenceStatus = 'unknown';
      this.storagePersistenceRequested = false;
      this.storagePersistenceRevision = 0;
      this.dailyEntries = [];
      this.dailyEntryDrafts = [];
      this.editorDrafts = [];
      this.results = [];
      this.lifeEvents = [];
      this.courses = [];
      this.selfReminders = [];
      this.weeklyReviews = [];
      this.monthlyReviews = [];
      this.settings = structuredClone(defaultSettings);
    },
  },
});
