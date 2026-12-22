<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { computed } from 'vue';
import HistoryTabs from '@/features/journal/ui/HistoryTabs.vue';
import YearBook from '@/features/journal/ui/YearBook.vue';
import { RouterLink } from 'vue-router';
import EventComparisonDetails from '@/features/analytics/ui/EventComparisonDetails.vue';
import ExternalAnalysisRange from '@/features/analysis/ui/ExternalAnalysisRange.vue';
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
  selection,
  months,
  topics,
  topic,
  selectedMonth,
  range,
  start,
  end,
  chartOpen,
  entries,
  rememberTimeline,
  chartState,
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
  <YearBook v-if="historyMonth" :month="historyMonth" @read="rememberMonth" />
  <PageShell v-else class="page--review page--trends">
    <ReviewHeading title="Моя история" :summary="allExperiments ? 'Личные эксперименты за всё время.' : undefined" />

    <HistoryTabs observations />
    <RouterLink v-if="allExperiments" class="period-return" to="/trends"><span aria-hidden="true">←</span> Вернуться к периоду</RouterLink>
    <div v-else class="observation-range">
      <HistoryRangeTabs v-model="range" :options="rangeOptions" />
      <RouterLink
        v-if="entries.length || decisionTimeline.length"
        data-observation="range"
        :to="{ path: '/more', state: chartState, query: { from: start, to: end, days: 'all' } }"
        @click.exact="rememberMonth"
        >Записи за период</RouterLink
      >
    </div>

    <ExternalAnalysisRange
      v-if="!allExperiments && (summary.coveredEntriesCount || decisionTimeline.length || initialHash === '#analysis-settings')"
      :range-months="range"
      :open="initialHash === '#analysis-settings'"
    />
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
        :chart-state="chartState"
        :months="months"
        :topics="topics"
        :options="trendMetricOptions"
        :selected-label="selectedTrendMetricInfo?.label"
        :selected-samples="selectedTrendMetricInfo?.samples"
        :chart-option="trendMetricOption"
        :description="trendMetricDescription"
        @read="rememberMonth"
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
        @read="rememberMonth"
      />
    </template>
  </PageShell>
</template>

<style scoped>
.period-return {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-block: 12px 18px;
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 10px;
  color: var(--desk-leaf);
  background: var(--desk-wash);
  font-weight: 650;
  text-decoration: none;
  transition: var(--control-transition);
}
.period-return:is(:hover, :focus-visible) {
  color: var(--desk-ink);
  background: var(--chip-selected-surface);
}
.observation-range {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 20px;
}
.observation-range a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-weight: 650;
  color: var(--desk-leaf);
  text-underline-offset: 4px;
}
.observation-range a:is(:hover, :focus-visible) {
  text-decoration-thickness: 2px;
}
.trends-empty-actions {
  display: flex;
  flex-wrap: wrap;
  column-gap: 8px;
}
</style>
