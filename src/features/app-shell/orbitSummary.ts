import { weeklyDecisionText } from '@/features/reviews/decisionText';
import { addDays, startOfWeek, toDateKey } from '@/services/dates';
import type { useAppStore } from '@/stores/app';

type Store = ReturnType<typeof useAppStore>;
type SummarySource = Pick<Store, 'entryByDate' | 'draftByDate' | 'reviewByWeek'> & {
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

// Never serialize store records, settings or drafts.
export function orbitSummary(store: SummarySource, weekly: boolean, now: Date) {
  const date = toDateKey(now);
  const at = now.toISOString();
  const saved = store.entryByDate(date) ? 'saved' : 'empty';
  return {
    version: 1 as const,
    daily: {
      at,
      date,
      entry: store.draftByDate(date) ? 'draft' : saved,
      goal: store.settings.activeFocusTitle.trim().slice(0, 200),
    },
    ...(weekly ? { weekly: { ...weeklyProjection(store, date), checkedAt: at } } : {}),
  };
}
