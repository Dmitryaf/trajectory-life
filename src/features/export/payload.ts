import type { CourseVersion } from '@/model/course';
import { coursePeriods } from '@/services/coursePeriods';
import { buildObservations, factorSummaries } from '@/features/analytics/observations';
import { entriesForPeriod, resultsForPeriod, summarize } from '@/features/analytics/periodSummary';
import { buildExperimentSummary, type ExperimentSummary } from '../analytics/experimentComparison';
import { experimentOverlapsRange } from '../experiments/model';
import { addDays, addMonths, endOfMonth, endOfWeek, startOfMonth, startOfWeek, todayKey } from '@/services/dates';
import { AI_REPORT_VERSION } from '@/model/dataVersions';
import {
  actionDirectionOptions,
  activityOptions,
  careerOptions,
  contextFactorOptions,
  externalCareerIdsForOptions,
  legacyActivityOptions,
  legacyCareerOptions,
  legacyContextFactorOptions,
  lifeAreaOptions,
  lifeEventTypeOptions,
  nutritionOptions,
  resultAreaOptions,
  specialDayOptions,
  type AppSettings,
  type DailyEntry,
  type ExperimentRecord,
  type LifeEventRecord,
  type MonthlyReview,
  type ResultRecord,
  type WeeklyReview,
} from '@/types';

export type AiReportPeriod = 'week' | 'month' | 'range';
export type ReviewForAnalysis<T extends WeeklyReview | MonthlyReview> = Omit<T, 'impression'>;

export type AiReportPayload = {
  app: 'trajectory';
  version: number;
  period: AiReportPeriod;
  rangeMonths?: number;
  start: string;
  end: string;
  dataThrough: string;
  generatedAt: string;
  summary: ReturnType<typeof summarize>;
  observations: ReturnType<typeof buildObservations>;
  factorSummaries: ReturnType<typeof factorSummaries>;
  experimentSummary: ExperimentSummary | null;
  experimentHistory: Array<{ record: ExperimentRecord; summary: ExperimentSummary | null }>;
  courses: CourseVersion[];
  coursePeriods: Array<{ from: string; to: string; versionIds: string[] }>;
  entries: DailyEntry[];
  results: ResultRecord[];
  lifeEvents: LifeEventRecord[];
  weeklyReview?: ReviewForAnalysis<WeeklyReview>;
  previousWeeklyReview?: ReviewForAnalysis<WeeklyReview>;
  weeklyReviews?: ReviewForAnalysis<WeeklyReview>[];
  monthlyReview?: ReviewForAnalysis<MonthlyReview>;
  previousMonthlyReview?: ReviewForAnalysis<MonthlyReview>;
  monthlyReviews?: ReviewForAnalysis<MonthlyReview>[];
  labels: ReturnType<typeof buildLabelDictionary>;
  settingsSnapshot: {
    activeDailyBlocks: AppSettings['activeDailyBlocks'];
    activeLifeAreas: string[];
    activeFocusTitle: string;
    focusOutcomeCriterion: string;
    focusReviewDate: string;
    externalEvidenceCriterion: string;
    nutritionGoalCriterion: string;
    experiment: AppSettings['experiment'] | null;
  };
};

export type AiReportSourceData = {
  courses?: CourseVersion[];
  entries: DailyEntry[];
  results: ResultRecord[];
  lifeEvents: LifeEventRecord[];
  reviews: WeeklyReview[];
  monthlyReviews: MonthlyReview[];
  settings: AppSettings;
};

function reviewForAnalysis<T extends WeeklyReview | MonthlyReview>(review: T): ReviewForAnalysis<T> {
  const { impression, ...exported } = review;
  return exported;
}

function findReviewForAnalysis<T extends WeeklyReview | MonthlyReview>(reviews: T[], match: (review: T) => boolean) {
  const review = reviews.find(match);
  return review && reviewForAnalysis(review);
}

export function buildAiReportPayload(
  period: Exclude<AiReportPeriod, 'range'>,
  anchor: string,
  source: AiReportSourceData,
): AiReportPayload {
  const start = period === 'week' ? startOfWeek(anchor) : startOfMonth(anchor);
  const end = period === 'week' ? endOfWeek(anchor) : endOfMonth(anchor);
  const dataThrough = end < todayKey() ? end : todayKey();
  return buildPayload(period, start, end, dataThrough, source, {
    weeklyReview: period === 'week' ? findReviewForAnalysis(source.reviews, (review) => review.weekStart === start) : undefined,
    previousWeeklyReview:
      period === 'week' ? findReviewForAnalysis(source.reviews, (review) => review.weekStart === addDays(start, -7)) : undefined,
    monthlyReview: period === 'month' ? findReviewForAnalysis(source.monthlyReviews, (review) => review.monthStart === start) : undefined,
    previousMonthlyReview:
      period === 'month' ? findReviewForAnalysis(source.monthlyReviews, (review) => review.monthStart === addMonths(start, -1)) : undefined,
  });
}

export function buildAiReportRangePayload(rangeMonths: number, anchor: string, source: AiReportSourceData): AiReportPayload {
  const start = startOfMonth(addMonths(anchor, -(rangeMonths - 1)));
  const end = anchor < todayKey() ? anchor : todayKey();
  return buildPayload('range', start, end, end, source, {
    rangeMonths,
  });
}

export function buildAiReportCustomRangePayload(start: string, end: string, source: AiReportSourceData): AiReportPayload {
  const dataThrough = end < todayKey() ? end : todayKey();
  return buildPayload('range', start, end, dataThrough, source, {});
}

function buildPayload(
  period: AiReportPeriod,
  start: string,
  end: string,
  dataThrough: string,
  source: AiReportSourceData,
  extra: Partial<AiReportPayload>,
): AiReportPayload {
  const periods = coursePeriods(source.courses ?? [], start, dataThrough);
  const courses = periods.flatMap((period) => period.versions).map((v) => (v.date < start ? { ...v, reason: '', closedGoal: null } : v));
  const last = courses.at(-1);
  const entries = dataThrough >= start ? entriesForPeriod(source.entries, start, dataThrough) : [];
  const factorItems = [...contextFactorOptions, ...source.settings.customContextFactorOptions];
  const externalCareerIds = externalCareerIdsForOptions(source.settings.customCareerOptions);
  const activeExperimentOverlaps =
    source.settings.experiment.active && experimentOverlapsRange(source.settings.experiment, start, dataThrough);

  return {
    app: 'trajectory',
    version: AI_REPORT_VERSION,
    period,
    start,
    end,
    dataThrough,
    generatedAt: new Date().toISOString(),
    summary: summarize(entries, externalCareerIds),
    observations: buildObservations(entries, factorItems),
    factorSummaries: factorSummaries(entries, factorItems),
    experimentSummary: activeExperimentOverlaps
      ? buildExperimentSummary(entries, source.settings.experiment, { start, end: dataThrough })
      : null,
    experimentHistory: source.settings.experimentHistory
      .filter((record) => experimentOverlapsRange(record, start, dataThrough))
      .map((record) => ({ record: { ...record }, summary: buildExperimentSummary(entries, record, { start, end: dataThrough }) })),
    courses,
    coursePeriods: periods.map(({ from, to, versions }) => ({ from, to, versionIds: versions.map((v) => v.id) })),
    entries,
    results: dataThrough >= start ? resultsForPeriod(source.results, start, dataThrough) : [],
    lifeEvents: source.lifeEvents
      .filter((event) => event.date >= start && event.date <= dataThrough)
      .sort((a, b) => b.date.localeCompare(a.date)),
    weeklyReviews: source.reviews
      .filter(
        (review) =>
          dataThrough >= start &&
          review.weekStart !== extra.weeklyReview?.weekStart &&
          (review.coveredThrough || addDays(review.weekStart, 6)) >= start &&
          review.weekStart <= dataThrough,
      )
      .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
      .map(reviewForAnalysis),
    monthlyReviews: source.monthlyReviews
      .filter(
        (review) =>
          dataThrough >= start &&
          review.monthStart !== extra.monthlyReview?.monthStart &&
          endOfMonth(review.monthStart) >= start &&
          review.monthStart <= dataThrough,
      )
      .sort((a, b) => a.monthStart.localeCompare(b.monthStart))
      .map(reviewForAnalysis),
    labels: buildLabelDictionary(source.settings),
    settingsSnapshot: {
      activeDailyBlocks: source.settings.activeDailyBlocks,
      activeLifeAreas: source.settings.activeLifeAreas,
      activeFocusTitle: last?.goal ?? '',
      focusOutcomeCriterion: last?.criterion ?? '',
      focusReviewDate: last?.reviewDate ?? '',
      externalEvidenceCriterion: '',
      nutritionGoalCriterion: source.settings.nutritionGoalCriterion,
      experiment: activeExperimentOverlaps ? { ...source.settings.experiment } : null,
    },
    ...extra,
  };
}

export function analysisRecordCounts(payload: AiReportPayload) {
  return {
    courses: payload.courses.length,
    entries: payload.entries.length,
    results: payload.results.length,
    events: payload.lifeEvents.length,
    reviews:
      (payload.weeklyReviews?.length ?? 0) +
      (payload.monthlyReviews?.length ?? 0) +
      Number(Boolean(payload.weeklyReview)) +
      Number(Boolean(payload.monthlyReview)),
    previousReviews: Number(Boolean(payload.previousWeeklyReview)) + Number(Boolean(payload.previousMonthlyReview)),
    experiments: payload.experimentHistory.length + Number(Boolean(payload.settingsSnapshot.experiment)),
  };
}

function buildLabelDictionary(settings: AppSettings) {
  const copyOptions = <T extends string>(options: Array<{ id: T; label: string; countsAsExternal?: boolean; archived?: boolean }>) =>
    options.map(({ id, label, countsAsExternal, archived }) => ({
      id,
      label,
      ...(countsAsExternal ? { countsAsExternal: true } : {}),
      ...(archived ? { archived: true } : {}),
    }));
  return {
    career: copyOptions([...careerOptions, ...legacyCareerOptions, ...settings.customCareerOptions]),
    lifeAreas: copyOptions([...lifeAreaOptions, ...settings.customLifeAreaOptions]),
    contextFactors: copyOptions([...contextFactorOptions, ...legacyContextFactorOptions, ...settings.customContextFactorOptions]),
    activities: copyOptions([...activityOptions, ...legacyActivityOptions, ...settings.customActivityOptions]),
    actionDirections: copyOptions(actionDirectionOptions),
    nutrition: copyOptions(nutritionOptions),
    specialDays: copyOptions(specialDayOptions),
    eventTypes: copyOptions(lifeEventTypeOptions),
    resultAreas: copyOptions([...resultAreaOptions, ...settings.customLifeAreaOptions]),
  };
}
