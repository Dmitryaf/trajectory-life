import { computed, ref } from 'vue';
import { addDays, todayKey } from '@/services/dates';
import { useAppStore } from '@/stores/app';
import { buildAiReportCustomRangePayload, buildAiReportPayload } from '../export/report';

export function useExternalAnalysis() {
  const store = useAppStore();
  const maxDate = todayKey();
  const period = ref<'week' | 'month' | 'custom'>('custom');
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
      entries: store.dailyEntries,
      results: store.results,
      lifeEvents: store.lifeEvents,
      reviews: store.weeklyReviews,
      monthlyReviews: store.monthlyReviews,
      settings: store.settings,
    };
    return period.value === 'custom'
      ? buildAiReportCustomRangePayload(start.value, end.value, source)
      : buildAiReportPayload(period.value, maxDate, source);
  });

  return { end, maxDate, payload, period, rangeError, start };
}
