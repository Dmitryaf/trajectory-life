import { courseAt, type CourseVersion } from '@/model/course';
import { weeklyDecisionText } from '@/features/reviews/decisionText';
import { addDays, startOfWeek, toDateKey } from '@/services/dates';
import type { useAppStore } from '@/stores/app';

type Store = ReturnType<typeof useAppStore>;
type SummarySource = Pick<Store, 'entryByDate' | 'draftByDate' | 'reviewByWeek'> & {
  courses?: CourseVersion[];
  settings: Pick<Store['settings'], 'activeFocusTitle'>;
};

export function weeklyProjection(store: Pick<SummarySource, 'reviewByWeek'>, date: string) {
  const weekStart = startOfWeek(date);
  const review = store.reviewByWeek(addDays(weekStart, -7));
  const updated = Date.parse(review?.updatedAt ?? '');
  return {
    weekStart,
    title: weeklyDecisionText(review).slice(0, 4000),
    reviewUpdatedAt: Number.isFinite(updated) ? new Date(updated).toISOString() : undefined,
  };
}

function dailyProjection(store: SummarySource, date: string, at: string) {
  const saved = store.entryByDate(date) ? 'saved' : 'empty';
  return {
    at,
    date,
    entry: store.draftByDate(date) ? 'draft' : saved,
    goal: (courseAt(store.courses ?? [], date)?.goal ?? store.settings.activeFocusTitle).trim().slice(0, 200),
  };
}

// Never serialize store records, settings or drafts.
export function orbitSummary(store: SummarySource, { daily, weekly }: { daily: boolean; weekly: boolean }, now: Date) {
  const date = toDateKey(now);
  const at = now.toISOString();
  return {
    version: 1 as const,
    ...(daily ? { daily: dailyProjection(store, date, at) } : {}),
    ...(weekly ? { weekly: { ...weeklyProjection(store, date), checkedAt: at } } : {}),
  };
}
