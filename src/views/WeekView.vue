<script setup lang="ts">
import ReviewSources from '@/features/reviews/ui/ReviewSources.vue';
import ReviewDesk from '@/features/reviews/ui/ReviewDesk.vue';

import PeriodReviewActions from '@/features/reviews/ui/PeriodReviewActions.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { computed } from 'vue';
import { RouterLink as Link } from 'vue-router';
import WeeklyExperimentCards from '../features/experiments/ui/WeeklyExperimentCards.vue';
import { buildWeeklyExperimentCards } from '../features/experiments/weeklyReview';
import PeriodAnalysisCard from '../features/reviews/ui/PeriodAnalysisCard.vue';
import PeriodDetails from '../features/reviews/ui/PeriodDetails.vue';
import ReviewHeader from '@/features/reviews/ui/ReviewHeader.vue';
import ReviewNotice from '../features/reviews/ui/ReviewNotice.vue';
import WeeklyReviewJournalLinks from '../features/reviews/ui/WeeklyReviewJournalLinks.vue';
import WeeklyReviewContext from '../features/reviews/ui/WeeklyReviewContext.vue';
import WeeklyReviewOverview from '../features/reviews/ui/WeeklyReviewOverview.vue';
import PeriodImpressionField from '../features/reviews/ui/PeriodImpressionField.vue';
import WeeklyDecisionFields from '../features/reviews/ui/WeeklyDecisionFields.vue';
import { usePeriodReview } from '../features/reviews/usePeriodReview';
import PageShell from '../shared/ui/layout/PageShell.vue';
import ReviewPaper from '@/features/reviews/ui/ReviewPaper.vue';
import EyebrowText from '../shared/ui/typography/EyebrowText.vue';
import { entriesForWeek, resultsForPeriod, summarize } from '../features/analytics';
import { addDays, endOfWeek, formatDate, startOfWeek, todayKey } from '../services/dates';
import { validDate } from '@/model/normalization';
import { useAppStore } from '../stores/app';
import { emptyWeeklyReview, externalCareerIdsForOptions, type WeeklyReview } from '../types';

const props = defineProps<{ initialWeek?: string; initialHash?: string }>();
const store = useAppStore();

const anchor = computed(() => validDate(props.initialWeek) || todayKey());
const start = computed(() => startOfWeek(anchor.value));
const end = computed(() => endOfWeek(anchor.value));
const entries = computed(() => entriesForWeek(store.dailyEntries, anchor.value));

const externalCareerIds = computed(() => externalCareerIdsForOptions(store.settings.customCareerOptions));
const summary = computed(() => summarize(entries.value, externalCareerIds.value));
const results = computed(() => resultsForPeriod(store.results, start.value, end.value));
const lifeEvents = computed(() =>
  store.lifeEvents.filter((event) => event.date >= start.value && event.date <= end.value).sort((a, b) => b.date.localeCompare(a.date)),
);
const experimentCards = computed(() =>
  buildWeeklyExperimentCards({
    start: start.value,
    end: end.value,
    weekEntries: entries.value,
    allEntries: store.dailyEntries,
    activeExperiment: store.settings.experiment,
    experimentHistory: store.settings.experimentHistory,
  }),
);
const {
  navigation,
  loadExport,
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
  savedReview,
  updateReviewContextOpen,
} = usePeriodReview<WeeklyReview>({
  period: 'week',
  anchor,
  start,
  emptyReview: emptyWeeklyReview,
  findReview: (weekStart) => store.reviewByWeek(weekStart),
  persistReview: (draft, expected, key) => store.saveReview(draft, expected, key),
  hasContext: (draft) =>
    [...draft.results, ...draft.highlights, draft.stateContext, draft.ifThenPlan, draft.support, draft.obstacle].some((value) =>
      value.trim(),
    ),
});
const previousReview = computed(() => store.reviewByWeek(addDays(start.value, -7)));
const recoveredReview = computed(() => {
  const weekStart = store.settings.firstUse.weekStart;
  if (store.settings.firstUse.status !== 'completed' || !weekStart || weekStart === start.value || !store.settings.firstUse.overviewSeen) {
    return null;
  }
  return store.reviewByWeek(weekStart) ?? null;
});
const recoveredWeekEnd = computed(() =>
  recoveredReview.value ? recoveredReview.value.coveredThrough || addDays(recoveredReview.value.weekStart, 6) : '',
);
const isRecoveredReview = computed(
  () =>
    Boolean(savedReview.value) &&
    store.settings.firstUse.weekStart === start.value &&
    store.settings.firstUse.overviewSeen &&
    (store.settings.firstUse.status === 'in_progress' || store.settings.firstUse.status === 'completed'),
);
const activeHash = computed(() => props.initialHash ?? window.location.hash);
const showRecoveredOverview = computed(() => isRecoveredReview.value && activeHash.value === '#first-use-overview');

const recoveredPeriodIsIncomplete = computed(
  () => Boolean(savedReview.value?.coveredThrough) && savedReview.value!.coveredThrough < addDays(savedReview.value!.weekStart, 6),
);
const hasDailyData = computed(() => summary.value.coveredEntriesCount > 0);
const hasJournalData = computed(() => results.value.length > 0 || lifeEvents.value.length > 0);
const hasPeriodData = computed(
  () => hasDailyData.value || hasJournalData.value || hasSavedReview.value || experimentCards.value.length > 0,
);
</script>

<template>
  <PageShell class="page--review page--week">
    <ReviewHeader
      period="week"
      :start="start"
      :end="end"
      :anchor="anchor"
      :empty="!hasPeriodData"
      :hint="reviewHint"
      :available="reviewAvailable"
      :navigation="navigation"
      :first="showRecoveredOverview"
    />

    <ReviewNotice v-if="recoveredReview && !hasSavedReview" tag="section" class="recovered-week-link">
      <div>
        <strong>Ваш первый обзор сохранён</strong>
        <p>
          Сейчас открыта другая неделя. Сохранённый обзор относится к
          {{ formatDate(recoveredReview.weekStart, { day: 'numeric', month: 'long' }) }} —
          {{ formatDate(recoveredWeekEnd, { day: 'numeric', month: 'long', year: 'numeric' }) }}.
        </p>
      </div>
      <ActionButton
        :as="Link"
        variant="secondary"
        class="context-action"
        :to="`/week?week=${recoveredReview.weekStart}#first-use-overview`"
      >
        Открыть обзор
      </ActionButton>
    </ReviewNotice>

    <template v-if="hasPeriodData || reviewAvailable">
      <article v-if="showRecoveredOverview && savedReview" id="first-use-overview" class="restored-week-overview">
        <div class="restored-week-overview__heading">
          <div>
            <EyebrowText tag="p">По вашим воспоминаниям</EyebrowText>
            <h2>Ваш обзор недели</h2>
            <p v-if="recoveredPeriodIsIncomplete" class="restored-week-overview__coverage">
              Ответы собраны по {{ formatDate(savedReview.coveredThrough, { day: 'numeric', month: 'long' }) }}. Остальные дни этой недели
              не считаются пропущенными.
            </p>
          </div>
        </div>
        <WeeklyReviewOverview :review="savedReview" />
        <WeeklyReviewJournalLinks :review="savedReview" />
        <div class="restored-week-overview__actions">
          <ActionButton :as="Link" variant="primary" to="/today">Записать сегодняшний день</ActionButton>
          <ActionButton v-if="!archived" :as="Link" variant="secondary" to="/today?first-use=edit">Исправить ответы</ActionButton>
        </div>
      </article>
      <ReviewDesk period="week" :start
        ><div class="my-page">
          <ReviewPaper
            v-if="reviewAvailable || hasSavedReview"
            :key="start"
            :archived="archived"
            :compact="showRecoveredOverview"
            period="week"
            :saved="savedReview"
            :dirty="dirty || actions.saving || !!actions.notice || actions.draftError"
          >
            <WeeklyDecisionFields
              v-model:decision="review.nextLever"
              v-model:outcome="review.previousPlanOutcome"
              :previous-review
              :previous-fields
            >
              <PeriodImpressionField v-model="review.impression" period="week" />
            </WeeklyDecisionFields>
            <WeeklyReviewContext
              v-if="reviewHasContext"
              v-model:results="review.results"
              v-model:highlights="review.highlights"
              v-model:state-context="review.stateContext"
              v-model:if-then-plan="review.ifThenPlan"
              v-model:support="review.support"
              v-model:obstacle="review.obstacle"
              :previous-fields="previousFields"
              :open="reviewContextOpen"
              @toggle="updateReviewContextOpen"
            />

            <PeriodReviewActions :actions="actions" label="Сохранить обзор" />
          </ReviewPaper>
          <ReviewNotice v-if="!reviewAvailable && !archived && !hasSavedReview" id="week-review" tag="section"
            >Обзор появится в конце недели</ReviewNotice
          >
          <p v-if="archived && !hasSavedReview">За этот период обзор не записан.</p>
        </div>
        <ReviewSources
          :key="start"
          period="week"
          :start
          :end
          :entries
          :results
          :events="lifeEvents"
          :custom-areas="store.settings.customLifeAreaOptions"
        >
          <PeriodAnalysisCard v-if="hasPeriodData" section-id="ai-analysis" :load-export="loadExport" /> </ReviewSources
      ></ReviewDesk>

      <PeriodDetails
        v-if="experimentCards.length"
        class="week-data-details"
        title="Эксперименты недели"
        :open="activeHash.startsWith('#experiment-')"
      >
        <WeeklyExperimentCards :experiments="experimentCards" :initial-hash="activeHash" />
      </PeriodDetails>
    </template>
  </PageShell>
</template>

<style scoped>
.recovered-week-link {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
}
.recovered-week-link .context-action {
  flex: 0 0 auto;
  white-space: nowrap;
}
.restored-week-overview {
  margin: 18px 0;
  padding: 24px;
  border: 1px solid var(--decision-follow-up-border);
  border-radius: 24px;
  background:
    radial-gradient(circle at 100% 0, var(--first-use-glow), transparent 34%),
    linear-gradient(145deg, var(--surface), var(--first-use-gradient));
  box-shadow: 0 18px 44px var(--first-use-shadow);
  scroll-margin-top: 96px;
}
.restored-week-overview__heading {
  display: flex;
  gap: 18px;
  align-items: start;
  justify-content: space-between;
  margin-bottom: 18px;
}
.restored-week-overview__heading h2 {
  margin: 0 0 7px;
  font-size: clamp(26px, 4vw, 36px);
}
.restored-week-overview__heading p:not(.eyebrow) {
  max-width: 620px;
  margin: 0;
}
.restored-week-overview__heading .restored-week-overview__coverage {
  margin-top: 10px !important;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--week-decision-badge-surface);
  color: var(--week-decision-badge-text);
  font-size: 12px;
  font-weight: 750;
}
.restored-week-overview__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
}
@media (max-width: 720px) {
  .recovered-week-link {
    align-items: stretch;
    flex-direction: column;
  }
  .restored-week-overview {
    padding: 20px;
  }
  .restored-week-overview__actions {
    flex-direction: column;
  }
  .restored-week-overview__actions .primary-button,
  .restored-week-overview__actions .secondary-button {
    width: 100%;
  }
}

.context-action {
  min-height: 40px;
  padding: 9px 13px;
  border-radius: 12px;
  box-shadow: none;
  font-size: 13px;
  line-height: 1.2;
}
</style>
