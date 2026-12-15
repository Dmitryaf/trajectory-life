import { computed, ref } from 'vue';
import { addDays, todayKey } from '@/services/dates';
import { useAppStore } from '@/stores/app';
import { buildAiReportCustomRangePayload, buildAiReportPayload, buildAiReportRangePayload } from '../export/report';

export function useExternalAnalysis(currentRangeMonths: () => number) {
  const store = useAppStore();
  const maxDate = todayKey();
  const period = ref<'current' | 'week' | 'month' | 'custom'>('current');
  const start = ref(addDays(maxDate, -30));
  const end = ref(maxDate);
  const rangeError = computed(() => {
    if (period.value !== 'custom') {
      return '';
    }
    if (!start.value || !end.value) {
      return 'Укажите начало и конец периода.';
    }
    if (start.value > end.value) {
      return 'Начало периода должно быть не позже окончания.';
    }
    if (end.value > maxDate) {
      return 'Период анализа может заканчиваться не позже сегодняшнего дня.';
    }
    return '';
  });
  const payload = computed(() => {
    if (rangeError.value) {
      return null;
    }
    const source = {
      courses: store.courses,
      entries: store.dailyEntries,
      results: store.results,
      lifeEvents: store.lifeEvents,
      reviews: store.weeklyReviews,
      monthlyReviews: store.monthlyReviews,
      settings: store.settings,
    };
    if (period.value === 'current') {
      return buildAiReportRangePayload(currentRangeMonths(), maxDate, source);
    }
    if (period.value === 'custom') {
      return buildAiReportCustomRangePayload(start.value, end.value, source);
    }
    return buildAiReportPayload(period.value, maxDate, source);
  });

  return { end, maxDate, payload, period, rangeError, start };
}
