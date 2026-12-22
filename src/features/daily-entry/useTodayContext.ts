import { computed, ref, watch, type Ref, type ComputedRef } from 'vue';
import { weeklyDecisionText } from '@/features/reviews/decisionText';
import { shouldShowAiAnalysisNudge } from '@/features/analysis/discovery';
import { addDays, endOfWeek, formatDate, startOfWeek, todayKey } from '@/services/dates';
import { editorDraftKey } from '@/model/editorDraft';
import type { useAppStore } from '@/stores/app';

type AppStore = ReturnType<typeof useAppStore>;

function hasPreviousTextOrAreas(store: AppStore, date: string) {
  const saved = store.entryByDate(date);
  const draft = store.draftByDate(date)?.entry;
  return Boolean(draft?.importantFact || draft?.lifeAreas.length || saved?.importantFact || saved?.lifeAreas.length);
}

export function usePreviousEntry(store: AppStore, date: Ref<string>, linked: ComputedRef<boolean>) {
  const hasPrevious = computed(() => hasPreviousTextOrAreas(store, date.value));
  const editingPrevious = ref(false);
  watch(
    [date, linked],
    () => {
      const draft = store.draftByDate(date.value)?.entry;
      editingPrevious.value =
        (linked.value && hasPrevious.value) ||
        Boolean((draft?.importantFact || draft?.lifeAreas.length) && !store.editorDraftByKey(editorDraftKey('line:' + date.value)));
    },
    { immediate: true },
  );
  return { hasPrevious, editingPrevious };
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
  const yesterdayDraft = computed(
    () =>
      isToday.value &&
      store.loaded &&
      Boolean(store.draftByDate(yesterday.value) || store.editorDraftByKey(editorDraftKey('line:' + yesterday.value))),
  );
  const showAiAnalysisNudge = computed(
    () => isToday.value && store.loaded && shouldShowAiAnalysisNudge(store.dailyEntries, store.settings.aiAnalysisNudgeDismissed),
  );

  return {
    recordedDays,
    currentWeeklyPlan,
    showAiAnalysisNudge,
    yesterday,
    yesterdayDraft,
  };
}
