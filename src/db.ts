import type { CourseVersion } from './model/course';
import Dexie, { type EntityTable } from 'dexie';
import { devicePath } from './services/deviceDiary';
import type { AppSettings, DailyEntry, DailyEntryDraft, LifeEventRecord, MonthlyReview, ResultRecord, WeeklyReview } from './types';
import { INDEXED_DB_VERSION } from './model/dataVersions';
import type { EditorDraft } from './model/editorDraft';
import type { SelfReminder } from './model/selfReminder';

export type CloudSyncBase = {
  userId: string;
  revision: number;
  snapshot: unknown;
};

class TrajectoryDatabase extends Dexie {
  dailyEntries!: EntityTable<DailyEntry, 'date'>;
  dailyEntryDrafts!: EntityTable<DailyEntryDraft, 'date'>;
  editorDrafts!: EntityTable<EditorDraft, 'key'>;
  results!: EntityTable<ResultRecord, 'id'>;
  lifeEvents!: EntityTable<LifeEventRecord, 'id'>;
  courses!: EntityTable<CourseVersion, 'id'>;
  selfReminders!: EntityTable<SelfReminder, 'id'>;
  weeklyReviews!: EntityTable<WeeklyReview, 'weekStart'>;
  monthlyReviews!: EntityTable<MonthlyReview, 'monthStart'>;
  settings!: EntityTable<AppSettings, 'id'>;
  cloudSyncBases!: EntityTable<CloudSyncBase, 'userId'>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      dailyEntries: '&date, updatedAt, careerState',
      results: '++id, date, area, createdAt',
      weeklyReviews: '&weekStart',
      settings: '&id',
    });
    this.version(2).stores({
      dailyEntries: '&date, updatedAt, careerState',
      results: '++id, date, area, createdAt',
      lifeEvents: '++id, date, type, createdAt',
      weeklyReviews: '&weekStart',
      settings: '&id',
    });
    this.version(3).stores({
      dailyEntries: '&date, updatedAt, careerState',
      results: '++id, date, area, createdAt',
      lifeEvents: '++id, date, type, createdAt',
      weeklyReviews: '&weekStart',
      monthlyReviews: '&monthStart',
      settings: '&id',
    });
    this.version(5).stores({
      dailyEntries: '&date, updatedAt, careerState',
      dailyEntryDrafts: '&date, updatedAt',
      results: '++id, date, area, createdAt',
      lifeEvents: '++id, date, type, createdAt',
      weeklyReviews: '&weekStart',
      monthlyReviews: '&monthStart',
      settings: '&id',
      cloudSyncBases: '&userId',
    });
    this.version(6).stores({ editorDrafts: '&key, updatedAt' });
    this.version(7).stores({ selfReminders: '&id' });
    this.version(INDEXED_DB_VERSION).stores({ courses: '&id, date' });
  }
}

const deviceDatabase = 'trajectory-device';
export const db = new TrajectoryDatabase(devicePath ? deviceDatabase : 'trajectory');

// Read the saved device diary only on an explicit request in the account document.
// Never bind the active store to the source connection or copy draft tables.
export async function readDeviceDiary() {
  const exists = await Dexie.exists(deviceDatabase);
  if (devicePath || !exists) {
    throw new Error('В этом браузере нет отдельного дневника.');
  }
  const source = new TrajectoryDatabase(deviceDatabase);
  try {
    await source.open();
    return await source.transaction('r', source.tables, async () => ({
      settings: await source.settings.get('main'),
      dailyEntries: await source.dailyEntries.toArray(),
      lifeEvents: await source.lifeEvents.toArray(),
      results: await source.results.toArray(),
      courses: await source.courses.toArray(),
      selfReminders: await source.selfReminders.toArray(),
      weeklyReviews: await source.weeklyReviews.toArray(),
      monthlyReviews: await source.monthlyReviews.toArray(),
    }));
  } finally {
    source.close();
  }
}
