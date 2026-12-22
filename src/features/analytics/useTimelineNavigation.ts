import { computed, onMounted, reactive, toRefs, type Ref } from 'vue';
import { useAuthStore } from '@/stores/auth';
import type { TimelineFilterType } from './reviewTimeline';

export type RangeMonths = 3 | 6 | 12;
export type TrendMetricId = 'sleep' | 'energy' | 'weight' | 'topic';

interface TimelineControls {
  range: RangeMonths;
  selectedTrendMetric: TrendMetricId;
  chartOpen: boolean;
  topic: string;
  selectedMonth: string;
  selectedEventKey: string;
  timelinePage: number;
  timelineType: TimelineFilterType;
  timelineDateFrom: string;
  timelineDateTo: string;
}

interface TimelineReturn {
  owner: string;
  position: number;
  hash: string;
  controls: TimelineControls;
  source?: { key: string; top: number };
  observation?: { link: string; top: number };
}

// Keep only the original navigation entry in memory, without putting filters or private text in the URL.
let previousTimeline: TimelineReturn | undefined;

export function useTimelineNavigation(archiveHash: Ref<string>) {
  const owner = useAuthStore().session?.user.id ?? 'local';
  const saved =
    previousTimeline?.owner === owner &&
    previousTimeline.position === window.history.state?.position &&
    previousTimeline.hash === archiveHash.value
      ? previousTimeline
      : undefined;
  previousTimeline = undefined;

  // A browser may evict the app while a source record is open.
  // Keep the chart selection on that navigation entry, never the text or search terms.
  const reading = window.history.state?.diaryChart;
  const controls = reactive<TimelineControls>(
    saved?.controls ?? {
      range: 3,
      selectedTrendMetric: 'sleep',
      chartOpen: true,
      topic: '',
      selectedMonth: '',
      selectedEventKey: '',
      timelinePage: 1,
      timelineType: 'all',
      timelineDateFrom: '',
      timelineDateTo: '',
    },
  );

  function rememberTimeline(key: string, event: MouseEvent) {
    const position = window.history.state?.position;
    if (
      typeof position !== 'number' ||
      !(event.currentTarget instanceof HTMLElement) ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    previousTimeline = {
      owner,
      position,
      hash: archiveHash.value,
      controls: { ...controls },
      source: { key, top: event.currentTarget.getBoundingClientRect().top },
    };
  }

  if (
    !saved &&
    reading?.owner === owner &&
    [3, 6, 12].includes(reading.range) &&
    ['sleep', 'weight', 'energy', 'topic'].includes(reading.metric) &&
    typeof reading.month === 'string' &&
    typeof reading.topic === 'string'
  ) {
    controls.range = reading.range;
    controls.selectedMonth = reading.month;
    controls.topic = reading.topic;
    controls.selectedTrendMetric = reading.metric;
  }

  onMounted(() => {
    const target = saved?.observation;
    if (!target) {
      return;
    }
    const link = Array.from(document.querySelectorAll<HTMLElement>('[data-observation]')).find(
      (el) => el.dataset.observation === target.link,
    );
    if (!link) {
      return;
    }
    const details = link.closest('details');
    if (details) {
      details.open = true;
    }
    requestAnimationFrame(() => {
      if (!link.isConnected) {
        return;
      }
      link.focus({ preventScroll: true });
      window.scrollBy({ top: link.getBoundingClientRect().top - target.top, behavior: 'instant' });
    });
  });

  // Carry only the chart selection through the journal and calendar, scoped to this profile.
  const chartState = computed(() => ({
    diaryChart: {
      owner,
      range: controls.range,
      metric: controls.selectedTrendMetric,
      month: controls.selectedMonth,
      topic: controls.topic,
    },
  }));

  function rememberMonth(event?: MouseEvent) {
    const position = window.history.state?.position;
    if (typeof position === 'number') {
      previousTimeline = { owner, position, hash: archiveHash.value, controls: { ...controls } };
      const source = event?.currentTarget;
      if (source instanceof HTMLElement && source.dataset.observation) {
        previousTimeline.observation = { link: source.dataset.observation, top: source.getBoundingClientRect().top };
      }
      try {
        window.history.replaceState({ ...window.history.state, ...chartState.value }, '');
      } catch {
        /* The in-memory return is still available. */
      }
    }
  }

  return { ...toRefs(controls), chartState, rememberMonth, restoredSource: saved?.source, rememberTimeline };
}
