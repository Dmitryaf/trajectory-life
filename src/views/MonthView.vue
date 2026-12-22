<script setup lang="ts">
import ReviewSources from '@/features/reviews/ui/ReviewSources.vue';
import ReviewDesk from '@/features/reviews/ui/ReviewDesk.vue';

import PeriodReviewActions from '@/features/reviews/ui/PeriodReviewActions.vue';
import MonthReviewContext from '@/features/reviews/ui/MonthReviewContext.vue';
import PeriodImpressionField from '@/features/reviews/ui/PeriodImpressionField.vue';
import SelfReminderReview from '@/features/self-reminders/ui/SelfReminderReview.vue';
import { monthWeekReviews } from '@/features/reviews/monthWeeks';
import { computed } from 'vue';
import PeriodAnalysisCard from '@/features/reviews/ui/PeriodAnalysisCard.vue';
import ReviewHeader from '@/features/reviews/ui/ReviewHeader.vue';
import ReviewNotice from '@/features/reviews/ui/ReviewNotice.vue';
import { usePeriodReview } from '@/features/reviews/usePeriodReview';
import { validDate } from '@/model/normalization';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import ReviewPaper from '@/features/reviews/ui/ReviewPaper.vue';
import { entriesForMonth, resultsForPeriod, summarize } from '@/features/analytics';
import { endOfMonth, startOfMonth, todayKey } from '@/services/dates';
import { useAppStore } from '@/stores/app';
import { emptyMonthlyReview, externalCareerIdsForOptions, type MonthlyReview } from '@/types';

const store = useAppStore();
const { initialMonth = '' } = defineProps<{ initialMonth?: string }>();
const anchor = computed(() => validDate(initialMonth) || todayKey());
const start = computed(() => startOfMonth(anchor.value));
const end = computed(() => endOfMonth(anchor.value));
const archiveEnd = computed(() => (end.value > todayKey() ? todayKey() : end.value));
const entries = computed(() => entriesForMonth(store.dailyEntries, anchor.value));
const externalCareerIds = computed(() => externalCareerIdsForOptions(store.settings.customCareerOptions));
const summary = computed(() => summarize(entries.value, externalCareerIds.value));
const results = computed(() => resultsForPeriod(store.results, start.value, end.value));
const lifeEvents = computed(() =>
  store.lifeEvents.filter((event) => event.date >= start.value && event.date <= end.value).sort((a, b) => b.date.localeCompare(a.date)),
);
const hasDailyData = computed(() => summary.value.coveredEntriesCount > 0);
const hasJournal = computed(() => results.value.length > 0 || lifeEvents.value.length > 0);
const savedWeeks = computed(() => monthWeekReviews(store.weeklyReviews, start.value, archiveEnd.value));
const hasPeriodData = computed(() => hasDailyData.value || hasJournal.value || hasSavedReview.value || savedWeeks.value.length > 0);
const {
  navigation,
  loadExport,
  savedReview,
  dirty,
  hasSavedReview,
  review,
  reviewAvailable,
  archived,
  reviewHint,
  reviewContextOpen,
  previousFields,
  reviewHasContext,
  actions,
  updateReviewContextOpen,
} = usePeriodReview<MonthlyReview>({
  period: 'month',
  anchor,
  start,
  emptyReview: emptyMonthlyReview,
  findReview: (monthStart) => store.reviewByMonth(monthStart),
  persistReview: (draft, expected, key) => store.saveMonthlyReview(draft, expected, key),
  hasContext: ({ mainPattern, support, obstacle, courseChange, ifThenPlan, nextFocus }) =>
    [mainPattern, support, obstacle, courseChange, ifThenPlan, nextFocus].some((text) => text.trim()),
});
</script>

<template>
  <PageShell class="page--review page--month">
    <ReviewHeader
      period="month"
      :start="start"
      :end="end"
      :anchor="anchor"
      :empty="!hasPeriodData"
      :hint="reviewHint"
      :available="reviewAvailable"
      :navigation="navigation"
    />

    <template v-if="hasPeriodData || reviewAvailable">
      <ReviewDesk period="month" :start
        ><div class="my-page">
          <ReviewPaper
            v-if="reviewAvailable || hasSavedReview"
            :key="start"
            :archived
            period="month"
            :saved="savedReview"
            :dirty="dirty || actions.saving || !!actions.notice || actions.draftError"
          >
            <PeriodImpressionField v-model="review.impression" period="month" />
            <MonthReviewContext
              v-if="reviewHasContext"
              v-model:main-pattern="review.mainPattern"
              v-model:next-focus="review.nextFocus"
              v-model:support="review.support"
              v-model:obstacle="review.obstacle"
              v-model:course-change="review.courseChange"
              :previous-fields="previousFields"
              :open="reviewContextOpen"
              @toggle="updateReviewContextOpen"
            />

            <SelfReminderReview :key="start" />
            <PeriodReviewActions :actions="actions" label="Сохранить обзор месяца" />
          </ReviewPaper>
          <ReviewNotice v-if="!reviewAvailable && !archived && !hasSavedReview" id="month-review" tag="section"
            >Обзор появится в конце месяца</ReviewNotice
          >
          <p v-if="archived && !hasSavedReview">За этот период обзор не записан.</p>
        </div>
        <ReviewSources
          :key="start"
          period="month"
          :start
          :end
          :entries
          :results
          :events="lifeEvents"
          :custom-areas="store.settings.customLifeAreaOptions"
          :weeks="savedWeeks"
        >
          <PeriodAnalysisCard v-if="hasPeriodData" section-id="ai-analysis" :load-export="loadExport" /> </ReviewSources
      ></ReviewDesk>
    </template>
  </PageShell>
</template>
