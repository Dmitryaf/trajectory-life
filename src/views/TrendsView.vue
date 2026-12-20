<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { computed } from 'vue';
import YearBook from '@/features/journal/ui/YearBook.vue';
import { RouterLink } from 'vue-router';
import EventComparisonDetails from '@/features/analytics/ui/EventComparisonDetails.vue';
import ExternalAnalysisRange from '@/features/analysis/ui/ExternalAnalysisRange.vue';
import HistoryOverviewCard from '@/features/analytics/ui/HistoryOverviewCard.vue';
import HistoryRangeTabs from '@/features/analytics/ui/HistoryRangeTabs.vue';
import HistoryTimeline from '@/features/analytics/ui/HistoryTimeline.vue';
import SleepNotes from '@/features/analytics/ui/SleepNotes.vue';
import TrendMetricDetails from '@/features/analytics/ui/TrendMetricDetails.vue';
import { useChangeHistoryView } from '@/features/analytics/useChangeHistoryView';
import ReviewHeading from '@/features/reviews/ui/ReviewPageHeading.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import PeriodEmptyGuide from '@/shared/ui/content/PeriodEmptyGuide.vue';

const props = withDefaults(defineProps<{ initialHash?: string; month?: string }>(), { initialHash: '', month: '' });
const historyMonth = computed(() => (props.month && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(props.month) ? props.month : ''));
const {
  currentMonth,
  selection,
  months,
  topics,
  compareEvent,
  topic,
  selectedMonth,
  range,
  chartOpen,
  entries,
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
  timelineTotal,
  displayedDecisionTimeline,
  timelineSummary,
  formatComparisonValue,
  observationLabel,
  selectEvent,
} = useChangeHistoryView(computed(() => props.initialHash));
</script>

<template>
  <nav class="trend-sections" aria-label="Разделы динамики">
    <RouterLink to="/trends" :aria-current="!historyMonth ? 'page' : undefined">Наблюдения</RouterLink>
    <RouterLink
      :to="{ path: '/trends', query: { month: historyMonth || selectedMonth || currentMonth } }"
      :aria-current="historyMonth ? 'page' : undefined"
      >Моя история</RouterLink
    >
  </nav>
  <YearBook v-if="historyMonth" :month="historyMonth" @read="rememberMonth" />
  <PageShell v-else class="page--review page--trends">
    <ReviewHeading title="Динамика" :summary="allExperiments ? 'Личные эксперименты за всё время.' : undefined" />

    <ActionButton v-if="allExperiments" :as="RouterLink" variant="secondary" to="/trends">Вернуться к периоду</ActionButton>
    <HistoryRangeTabs v-else v-model="range" :options="rangeOptions" />

    <PeriodEmptyGuide v-if="allExperiments && !decisionTimeline.length">
      <strong>Завершённых экспериментов пока нет</strong>
    </PeriodEmptyGuide>
    <PeriodEmptyGuide v-else-if="summary.coveredEntriesCount === 0 && decisionTimeline.length === 0">
      <strong>За этот период пока нет записей</strong>
      <p>Здесь появятся события, итоги, впечатления и решения из обзоров.</p>
      <div class="trends-empty-actions">
        <ActionButton :as="RouterLink" variant="secondary" to="/today">Перейти к записи за день</ActionButton>
        <ActionButton v-if="hasArchivedExperiments" :as="RouterLink" variant="secondary" to="/trends#experiments">
          Завершённые эксперименты
        </ActionButton>
      </div>
    </PeriodEmptyGuide>

    <template v-else>
      <TrendMetricDetails
        v-if="!allExperiments && (summary.coveredEntriesCount || trendMetricOptions.length)"
        v-model="selectedTrendMetric"
        v-model:open="chartOpen"
        v-model:topic="topic"
        v-model:selected-month="selectedMonth"
        :selection="selection"
        :months="months"
        :topics="topics"
        :options="trendMetricOptions"
        :selected-label="selectedTrendMetricInfo?.label"
        :selected-samples="selectedTrendMetricInfo?.samples"
        :chart-option="trendMetricOption"
        :description="trendMetricDescription"
        @read="rememberMonth"
        @compare="compareEvent"
      />
      <HistoryOverviewCard
        v-if="!allExperiments && summary.coveredEntriesCount"
        :cues="primaryCues"
        :covered-entries="summary.coveredEntriesCount"
      />
      <SleepNotes v-if="!allExperiments" :entries="entries" />
      <HistoryTimeline
        v-if="decisionTimeline.length || (!allExperiments && hasArchivedExperiments)"
        :id="allExperiments ? 'experiments' : undefined"
        v-model:page="timelinePage"
        v-model:filter-type="timelineType"
        v-model:date-from="timelineDateFrom"
        v-model:date-to="timelineDateTo"
        :all-experiments="allExperiments"
        :has-period-items="decisionTimeline.length > 0"
        :invalid-range="invalidTimelineRange"
        :items="displayedDecisionTimeline"
        :summary="timelineSummary"
        :total="timelineTotal"
        :page-count="timelinePageCount"
        :restored-source="restoredSource"
        @open-source="rememberTimeline"
      >
        <template v-if="!allExperiments && hasArchivedExperiments" #actions>
          <ActionButton :as="RouterLink" variant="secondary" to="/trends#experiments">Завершённые эксперименты</ActionButton>
        </template>
      </HistoryTimeline>
      <EventComparisonDetails
        v-if="!allExperiments && lifeEvents.length"
        :events="lifeEvents"
        :selected-key="selectedEventKey"
        :selected-event="selectedEvent"
        :comparison="eventComparison"
        :metrics="eventComparisonMetrics"
        :event-key="eventKey"
        :format-value="formatComparisonValue"
        :observation-label="observationLabel"
        @select="selectEvent"
      />
    </template>
    <ExternalAnalysisRange
      v-if="!allExperiments && (summary.coveredEntriesCount || decisionTimeline.length || initialHash === '#analysis-settings')"
      :range-months="range"
      :open="initialHash === '#analysis-settings'"
  /></PageShell>
</template>

<style scoped>
.trends-empty-actions {
  display: flex;
  flex-wrap: wrap;
  column-gap: 8px;
}
</style>

<style scoped>
.trend-sections {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 20px;
  margin-bottom: 12px;
}
.trend-sections a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  color: var(--navy);
  text-decoration: none;
  font-weight: 700;
  border-bottom: 2px solid transparent;
}
.trend-sections a[aria-current='page'],
.trend-sections a:hover {
  border-color: currentColor;
  color: var(--brand-strong);
}
</style>
