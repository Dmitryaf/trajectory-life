import type { FirstUseState } from '@/types';
import { isArchivedReview } from '../reviews/periods';
import { addDays, todayKey } from '@/services/dates';
import type { useAppStore } from '@/stores/app';

export function isFirstUsePrimary(firstUse: FirstUseState, editRequested = false): boolean {
  return firstUse.status === 'not_started' || firstUse.status === 'in_progress' || (editRequested && firstUse.status === 'completed');
}

export const returnAfterDays = 7;

function pausedReview(state: FirstUseState, today: string) {
  const cutoff = addDays(today, -returnAfterDays);
  return state.status === 'in_progress' && state.periodEnd && state.periodEnd <= cutoff && state.updatedAt.slice(0, 10) <= cutoff;
}

export function firstUseScreen(store: ReturnType<typeof useAppStore>, mode: unknown, today = todayKey()) {
  const { firstUse, activeFocusTitle, experiment, experimentHistory } = store.settings;
  if (mode === 'start') {
    return 'choice';
  }
  if (firstUse.weekStart && isArchivedReview('week', firstUse.weekStart, today)) {
    return 'day';
  }
  if (mode === 'remember' || mode === 'day' || (mode !== 'resume' && pausedReview(firstUse, today))) {
    return 'day';
  }
  if (firstUse.status !== 'not_started' && isFirstUsePrimary(firstUse, mode === 'edit')) {
    return 'review';
  }
  // A legacy profile can have default settings without ever seeing the welcome screen.
  // An explicit skip also sets "available", but has a timestamp.
  const legacy = firstUse.status === 'available' && !firstUse.updatedAt && store.cloudSyncStatus === 'synced';
  if (!legacy && firstUse.status !== 'not_started') {
    return 'day';
  }
  if (store.cloudSyncStatus !== 'disabled' && store.cloudSyncStatus !== 'synced') {
    return 'day';
  }
  const records = [
    store.dailyEntries,
    store.results,
    store.lifeEvents,
    store.courses,
    store.selfReminders,
    store.weeklyReviews,
    store.monthlyReviews,
    store.dailyEntryDrafts,
    store.editorDrafts.filter((draft) => !draft.key.startsWith('line:first')),
    experimentHistory,
  ];
  if (records.some((rows) => rows.length) || activeFocusTitle || experiment.id) {
    return 'day';
  }
  return 'choice';
}
