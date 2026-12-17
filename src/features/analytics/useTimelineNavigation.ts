import { reactive, toRefs, type Ref } from 'vue';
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
  source: { key: string; top: number };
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

  const controls = reactive<TimelineControls>(
    saved?.controls ?? {
      range: 3,
      selectedTrendMetric: 'sleep',
      chartOpen: true,
      topic: '',
      selectedMonth: '',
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

  return { ...toRefs(controls), restoredSource: saved?.source, rememberTimeline };
}
