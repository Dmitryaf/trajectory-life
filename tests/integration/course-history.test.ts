import 'fake-indexeddb/auto';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, beforeEach, afterAll } from 'vitest';
import { db } from '@/db';
import { useAppStore } from '@/stores/app';
import { courseAt, courseInPeriod, initialCourse, type CourseVersion } from '@/model/course';
import { defaultSettings } from '@/types';
import { mergeCloudSnapshots, CloudMergeConflictError } from '@/features/sync/merge';
import { normalizeSnapshot } from '@/features/backup/snapshot';
function version(id: string, date: string, time = '12'): CourseVersion {
  const createdAt = date + 'T' + time + ':00:00.000Z';
  return {
    ...initialCourse(defaultSettings),
    id,
    date,
    createdAt,
    updatedAt: createdAt,
    goalId: '',
    reason: '',
    closedGoal: null,
    focus: id,
  };
}
beforeEach(async () => {
  await db.delete();
  await db.open();
  setActivePinia(createPinia());
});
afterAll(() => db.delete());
describe('course history', () => {
  it('retains the starting context and every change, including the same day', async () => {
    const store = useAppStore();
    const a = version('a', '2026-07-12'),
      b = version('b', '2026-08-03'),
      c = version('c', '2026-08-03', '15'),
      d = version('d', '2026-09-10');
    await store.saveCourse(a, null, 'draft');
    await store.saveCourse(b, a, 'draft');
    await store.saveCourse(c, b, 'draft');
    await store.saveCourse(d, c, 'draft');
    expect(courseAt(store.courses, '2026-07-01')).toBeUndefined();
    expect(courseAt(store.courses, '2026-08-03')).toEqual(c);
    expect(courseInPeriod(store.courses, '2026-08-01', '2026-08-31')).toEqual([a, b, c]);
    await store.saveCourse({ ...b, focus: 'corrected' }, b, 'draft');
    const backup = store.exportData();
    await store.clearAll({ syncCloud: false });
    expect(await db.courses.count()).toBe(0);
    await store.importData(backup);
    expect(store.courses.map((v) => v.focus)).toEqual(['a', 'corrected', 'c', 'd']);
    await expect(store.saveCourse({ ...b, focus: 'stale' }, b, 'draft')).rejects.toThrow();
  });
  it('keeps old goals separate and rejects competing offline revisions', () => {
    const base = { ...useAppStore().exportData(), version: 15, courses: undefined };
    expect(normalizeSnapshot(base).courses).toEqual([]);
    const a = version('a', '2026-07-12'),
      b = version('b', '2026-08-03');
    expect(() => mergeCloudSnapshots(base, { ...base, courses: [a] }, { ...base, courses: [b] })).toThrow(CloudMergeConflictError);
    expect(() => normalizeSnapshot({ ...base, courses: [a, a] })).toThrow();
    expect(mergeCloudSnapshots(base, { ...base, courses: [a] }, base).courses).toEqual([a]);
  });
});
