import { computed, type Ref } from 'vue';
import type { useAppStore } from '@/stores/app';
import { addDays } from '@/services/dates';
import { isArchivedReview } from '../reviews/periods';
import { useReviewReminders } from '@/features/reviews/useReviewReminders';
import { returnAfterDays } from './priority';
import { recommendedFirstUsePeriod } from './period';

type Store = ReturnType<typeof useAppStore>;

// Ignore today's entries: saving the first line back must not bring a backlog into view.
export function returningAfterBreak(store: Store, today: string) {
  const cutoff = addDays(today, -returnAfterDays);
  let past = false;
  function recent(date: string) {
    if (!date || date >= today) {
      return false;
    }
    past = true;
    return date > cutoff;
  }
  for (const rows of [store.dailyEntries, store.results, store.lifeEvents, store.courses]) {
    if (rows.some((row) => recent(row.date))) {
      return false;
    }
  }
  if (store.weeklyReviews.some((row) => recent(row.coveredThrough || row.weekStart))) {
    return false;
  }
  if (store.monthlyReviews.some((row) => recent(row.monthStart))) {
    return false;
  }
  return past || (store.settings.firstUse.status === 'in_progress' && store.settings.firstUse.periodEnd <= cutoff);
}

export function useFirstWeek(store: Store, today: Ref<string>) {
  const invitations = useReviewReminders();
  const returning = computed(() => returningAfterBreak(store, today.value));
  const offer = computed(() => {
    const week = recommendedFirstUsePeriod(today.value).weekStart;
    return (
      !returning.value &&
      store.settings.firstUse.status === 'available' &&
      store.dailyEntries.length > 0 &&
      !invitations?.reminders.value.some((item) => item.period === 'week') &&
      invitations?.dismissed.value.week !== week &&
      !store.reviewByWeek(week)
    );
  });
  const canResume = computed(
    () => store.settings.firstUse.status === 'in_progress' && !isArchivedReview('week', store.settings.firstUse.weekStart, today.value),
  );
  return { returning, offer, canResume };
}
