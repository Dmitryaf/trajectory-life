import { useObservations } from './useObservations';
import { type LifeEventRecord } from '@/types';
import { courseDescription, courseHeadline } from '@/model/course';
import { computed, ref, watch, type Ref } from 'vue';
import { monthlyTimeline, timelineTypeOptions, weeklyTimeline, type TimelineItem } from './reviewTimeline';
import { buildEventComparison, type EventComparisonMetric } from './eventComparison';
import { entriesForPeriod, resultsForPeriod, summarize } from './periodSummary';
import { buildRangeReviewCues, selectPrimaryReviewCues } from './reviewCues';
import { addMonths, startOfWeek, formatDate, formatMinutes, startOfMonth, todayKey } from '@/services/dates';
import { buildExperimentSummary } from './experimentComparison';
import { experimentDecisionLabel } from '../experiments/model';
import { pageCount, pageItems } from '@/services/pagination';
import { useAppStore } from '@/stores/app';
import { useTimelineNavigation, type RangeMonths } from './useTimelineNavigation';
import { contextFactorOptions, externalCareerIdsForOptions, lifeEventTypeOptions, type ExperimentRecord } from '@/types';

export type { RangeMonths } from './useTimelineNavigation';
const timelinePageSize = 10;

export function useChangeHistoryView(archiveHash: Ref<string>) {
  const store = useAppStore();
  const {
    range,
    timelinePage,
    timelineType,
    timelineDateFrom,
    timelineDateTo,
    selectedTrendMetric,
    chartOpen,
    topic,
    selectedMonth,
    restoredSource,
    rememberTimeline,
    rememberMonth,
  } = useTimelineNavigation(archiveHash);
  const allExperiments = computed(() => archiveHash.value === '#experiments' || archiveHash.value.startsWith('#experiment-'));
  const hasArchivedExperiments = computed(() => store.settings.experimentHistory.length > 0);
  const selectedEventKey = ref('');
  const rangeOptions: Array<{ value: RangeMonths; label: string }> = [
    { value: 3, label: '3 месяца' },
    { value: 6, label: '6 месяцев' },
    { value: 12, label: '12 месяцев' },
  ];

  const externalCareerIds = computed(() => externalCareerIdsForOptions(store.settings.customCareerOptions));
  const end = computed(() => todayKey());
  const start = computed(() => startOfMonth(addMonths(todayKey(), -(range.value - 1))));
  const entries = computed(() => entriesForPeriod(store.dailyEntries, start.value, end.value));
  const results = computed(() => resultsForPeriod(store.results, start.value, end.value));
  const lifeEvents = computed(() =>
    store.lifeEvents.filter((event) => event.date >= start.value && event.date <= end.value).sort((a, b) => b.date.localeCompare(a.date)),
  );
  const summary = computed(() => summarize(entries.value, externalCareerIds.value));
  const contextFactorItems = computed(() => [...contextFactorOptions, ...store.settings.customContextFactorOptions]);
  const cues = computed(() =>
    buildRangeReviewCues(range.value, entries.value, results.value, lifeEvents.value, externalCareerIds.value, contextFactorItems.value),
  );
  const primaryCues = computed(() => selectPrimaryReviewCues(cues.value));

  const { selection, months, topics, trendMetricOptions, selectedTrendMetricInfo, trendMetricOption, trendMetricDescription } =
    useObservations({ start, end, entries, results, lifeEvents, externalCareerIds, summary, selectedTrendMetric, topic, selectedMonth });
  function compareEvent(event: LifeEventRecord) {
    selectEvent(event);
    const pane = document.querySelector<HTMLDetailsElement>('.trends-event-details');
    if (pane) {
      pane.open = true;
      pane.querySelector('summary')?.focus({ preventScroll: true });
      pane.scrollIntoView({ block: 'start' });
    }
  }
  function eventKey(event: (typeof store.lifeEvents)[number]): string {
    return `${event.date}|${event.createdAt}`;
  }
  watch(
    lifeEvents,
    (events) => {
      if (!events.some((event) => eventKey(event) === selectedEventKey.value)) {
        selectedEventKey.value = events[0] ? eventKey(events[0]) : '';
      }
    },
    { immediate: true },
  );
  watch([range, timelineType, timelineDateFrom, timelineDateTo], () => {
    timelinePage.value = 1;
  });
  const selectedEvent = computed(() => lifeEvents.value.find((event) => eventKey(event) === selectedEventKey.value) ?? null);
  const eventComparison = computed(() =>
    selectedEvent.value
      ? buildEventComparison(selectedEvent.value.date, store.dailyEntries, store.results, externalCareerIds.value, 14, end.value)
      : null,
  );
  const eventComparisonMetrics = computed(() =>
    (eventComparison.value?.metrics ?? []).filter(
      (metric) => metric.id === 'results' || ((metric.beforeSamples ?? 0) >= 3 && (metric.afterSamples ?? 0) >= 3),
    ),
  );

  function experimentTimelineContent(record: ExperimentRecord): Pick<TimelineItem, 'detail'> {
    const experimentSummary = buildExperimentSummary(store.dailyEntries, record);
    const parts = [`Вывод: ${record.conclusion}`];
    const decision = experimentDecisionLabel(record.decision);
    if (decision) {
      parts.push(`Дальше: ${decision.toLocaleLowerCase('ru-RU')}`);
    }
    if (!experimentSummary) {
      return { detail: parts.join('. ') };
    }
    parts.push(
      `Условие выполнено в ${experimentSummary.adherenceCompletedDays} из ${experimentSummary.adherenceMarkedDays} отмеченных дней; без отметки — ${experimentSummary.adherenceUnmarkedDays}`,
    );
    return { detail: parts.join('. ') };
  }

  const decisionTimeline = computed<TimelineItem[]>(() =>
    (
      [
        ...lifeEvents.value.map<TimelineItem>((event) => ({
          key: `event:${event.id ?? event.createdAt}`,
          date: event.date,
          to: event.id !== undefined ? `/events?entry=${event.id}` : `/events?from=${event.date}&to=${event.date}`,
          type: lifeEventTypeOptions.find((option) => option.id === event.type)?.label ?? 'Событие',
          tone: 'event',
          title: event.title.trim() || 'Открыть запись',
          detail: event.note === event.title ? '' : event.note,
        })),
        ...results.value.map<TimelineItem>((result) => ({
          key: `result:${result.id ?? result.createdAt}`,
          date: result.date,
          to: result.id !== undefined ? `/results?entry=${result.id}` : `/results?from=${result.date}&to=${result.date}`,
          type: 'Итог',
          tone: 'result',
          title: result.title.trim() || 'Открыть итог',
          detail: result.note === result.title ? '' : result.note,
        })),
        ...store.courses
          .map<TimelineItem>((v, i) => ({
            key: 'course:' + v.id,
            date: v.date,
            type: 'Мои ориентиры',
            tone: 'course',
            title: courseHeadline(v, store.courses[i - 1]),
            detail: courseDescription(v, store.courses[i - 1]),
            to: '/course?version=' + encodeURIComponent(v.id) + '&date=' + v.date,
          }))
          .reverse(),
        ...store.weeklyReviews.flatMap((review) => weeklyTimeline(review, end.value)),
        ...store.monthlyReviews.flatMap((review) => monthlyTimeline(review, end.value)),
        ...store.settings.experimentHistory.map<TimelineItem>((record) => ({
          key: `experiment:${record.id}`,
          date: record.endDate,
          to: `/week?week=${startOfWeek(record.endDate)}#experiment-${encodeURIComponent(record.id)}`,
          type: 'Эксперимент',
          tone: 'experiment',
          title: record.title,
          ...experimentTimelineContent(record),
        })),
      ] satisfies TimelineItem[]
    )
      .filter((item) => (allExperiments.value ? item.tone === 'experiment' : item.date >= start.value && item.date <= end.value))
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  const invalidTimelineRange = computed(() =>
    Boolean(timelineDateFrom.value && timelineDateTo.value && timelineDateFrom.value > timelineDateTo.value),
  );
  const filteredTimeline = computed(() => {
    if (allExperiments.value) {
      return decisionTimeline.value;
    }
    if (invalidTimelineRange.value) {
      return [];
    }
    return decisionTimeline.value.filter(
      (item) =>
        (timelineType.value === 'all' || item.tone === timelineType.value) &&
        (!timelineDateFrom.value || item.date >= timelineDateFrom.value) &&
        (!timelineDateTo.value || (item.periodStart ?? item.date) <= timelineDateTo.value),
    );
  });
  const timelinePageCount = computed(() => pageCount(filteredTimeline.value.length, timelinePageSize));
  if (restoredSource) {
    const index = filteredTimeline.value.findIndex((item) => item.key === restoredSource.key);
    timelinePage.value = index < 0 ? Math.min(timelinePage.value, timelinePageCount.value) : Math.floor(index / timelinePageSize) + 1;
  }
  const displayedDecisionTimeline = computed(() => pageItems(filteredTimeline.value, timelinePage.value, timelinePageSize));
  watch(
    [archiveHash, decisionTimeline],
    ([hash, timeline]) => {
      if (!hash.startsWith('#experiment-')) {
        return;
      }
      const position = timeline.findIndex((item) => `#experiment-${item.key.slice('experiment:'.length)}` === hash);
      if (position >= 0) {
        timelinePage.value = Math.floor(position / timelinePageSize) + 1;
      }
    },
    { immediate: !restoredSource },
  );
  watch(allExperiments, () => {
    if (!archiveHash.value.startsWith('#experiment-')) {
      timelinePage.value = 1;
    }
  });
  watch(timelinePageCount, (count) => {
    timelinePage.value = Math.min(timelinePage.value, count);
  });
  const timelineSummary = computed(() =>
    timelineTypeOptions
      .map((option) => ({ ...option, count: filteredTimeline.value.filter((item) => item.tone === option.tone).length }))
      .filter((item) => item.count > 0),
  );

  function formatComparisonValue(value: number | null, format: EventComparisonMetric['format']): string {
    if (value === null) {
      return '—';
    }
    if (format === 'minutes') {
      return formatMinutes(Math.round(value));
    }
    if (format === 'number') {
      return `${Math.round(value * 10) / 10}/5`;
    }
    if (format === 'weight') {
      return `${Math.round(value * 10) / 10} кг`;
    }
    if (format === 'percent') {
      return `${Math.round(value)}%`;
    }
    return String(Math.round(value));
  }
  function observationLabel(samples: number | null): string {
    if (samples === null) {
      return '';
    }
    if (samples === 0) {
      return 'нет наблюдений';
    }
    const lastTwo = samples % 100;
    const last = samples % 10;
    let noun = 'наблюдений';
    if (lastTwo < 11 || lastTwo > 14) {
      if (last === 1) {
        noun = 'наблюдение';
      } else if (last >= 2 && last <= 4) {
        noun = 'наблюдения';
      }
    }
    return `${samples} ${noun}`;
  }
  function selectEvent(event: (typeof store.lifeEvents)[number]) {
    selectedEventKey.value = eventKey(event);
  }
  return {
    currentMonth: computed(() => end.value.slice(0, 7)),
    selection,
    months,
    topics,
    compareEvent,
    range,
    chartOpen,
    topic,
    selectedMonth,
    rememberTimeline,
    rememberMonth,
    restoredSource,
    allExperiments,
    hasArchivedExperiments,
    timelinePage,
    timelinePageCount,
    timelineType,
    timelineDateFrom,
    timelineDateTo,
    invalidTimelineRange,
    selectedEventKey,
    selectedTrendMetric,
    rangeOptions,
    summary,
    entries,
    primaryCues,
    trendMetricOptions,
    selectedTrendMetricInfo,
    trendMetricOption,
    trendMetricDescription,
    eventKey,
    selectedEvent,
    eventComparison,
    eventComparisonMetrics,
    lifeEvents,
    decisionTimeline,
    timelineTotal: computed(() => filteredTimeline.value.length),
    displayedDecisionTimeline,
    timelineSummary,
    formatComparisonValue,
    observationLabel,
    selectEvent,
    formatDate,
  };
}
