import { computed, type ComputedRef } from 'vue';
import { weeklyDecisionText } from '@/features/reviews/decisionText';
import { shouldShowAiAnalysisNudge } from '@/features/analysis/discovery';
import { addDays, endOfWeek, formatDate, startOfWeek, todayKey } from '@/services/dates';
import type { useAppStore } from '@/stores/app';

type AppStore = ReturnType<typeof useAppStore>;

export function hasDailyNote(store: AppStore, date: string) {
  const saved = store.entryByDate(date);
  const draft = store.draftByDate(date)?.entry;
  return Boolean(
    draft?.importantFact || draft?.lifeAreas.length || (store.settings.showDailyNote && (saved?.importantFact || saved?.lifeAreas.length)),
  );
}

export function useTodayContext(store: AppStore, isToday: ComputedRef<boolean>, hash?: () => string | undefined) {
  const recordedDays = computed(() => [
    ...new Set([...store.dailyEntries, ...store.results, ...store.lifeEvents].map((item) => item.date)),
  ]);
  const currentWeeklyPlan = computed(() => {
    const sourceWeek = addDays(startOfWeek(todayKey()), -7);
    const review = store.settings.showWeeklyDecision || hash?.() === '#weekly-decision' ? store.reviewByWeek(sourceWeek) : undefined;
    return {
      decision: weeklyDecisionText(review),
      plan: review?.ifThenPlan.trim() ?? '',
      period: `${formatDate(startOfWeek(todayKey()), { day: 'numeric', month: 'short' })}–${formatDate(endOfWeek(todayKey()), { day: 'numeric', month: 'short' })}`,
      source: `/week?week=${sourceWeek}#week-review`,
    };
  });
  const yesterday = computed(() => addDays(todayKey(), -1));
  const yesterdayMissing = computed(
    () => isToday.value && store.loaded && store.dailyEntries.length > 0 && !store.entryByDate(yesterday.value),
  );
  const showAiAnalysisNudge = computed(
    () => isToday.value && store.loaded && shouldShowAiAnalysisNudge(store.dailyEntries, store.settings.aiAnalysisNudgeDismissed),
  );

  return {
    recordedDays,
    currentWeeklyPlan,
    showAiAnalysisNudge,
    yesterday,
    yesterdayMissing,
  };
}
