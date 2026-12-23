import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { buildAiReportPayload } from '../export/report';
import { addDays, addMonths, formatDate, todayKey } from '@/services/dates';
import { notifySaved, notifyUnknownError } from '@/services/notifications';
import { plainCopy } from '@/services/plain';
import { useAppStore } from '@/stores/app';
import type { MonthlyReview, WeeklyReview } from '@/types';
import { captureReviewSave } from './telemetry';
import { setSyncEditorDirty } from '../sync/editing';
import { ReviewChangedError, sameReviewVersion } from './version';
import { useEditorDraft } from '../editor-drafts/useEditorDraft';
import { editorDraftKey } from '@/model/editorDraft';
import { isArchivedReview, reviewOpensOn, reviewPath, type ReviewPeriod } from './periods';
import { useReviewReminders } from './useReviewReminders';

type PeriodReview = WeeklyReview | MonthlyReview;

type PeriodReviewOptions<T extends PeriodReview> = {
  period: ReviewPeriod;
  anchor: Readonly<Ref<string>>;
  start: Readonly<Ref<string>>;
  emptyReview: (start: string) => T;
  findReview: (start: string) => T | undefined;
  persistReview: (review: T, expected: T | null, draftKey: string) => Promise<void>;
  hasContext: (review: T) => boolean;
  afterLoad?: (review: T) => void;
};

const periodLabels = {
  week: {
    saved: 'Обзор недели сохранён',
    saveError: 'Не удалось сохранить обзор недели',
  },
  month: {
    saved: 'Итог месяца сохранён',
    saveError: 'Не удалось сохранить итог месяца',
  },
} as const;

let nextEditorId = 0;

function draftSignature(review: PeriodReview) {
  return JSON.stringify({ ...review, updatedAt: '' });
}

export function usePeriodReview<T extends PeriodReview>(options: PeriodReviewOptions<T>) {
  const store = useAppStore();
  const router = useRouter();
  const calendar = useReviewReminders();
  const labels = periodLabels[options.period];
  const review = reactive(options.emptyReview(options.start.value)) as T;
  const reviewSaving = ref(false);
  const saveResult = ref<'idle' | 'error' | 'saved'>('idle');
  const reviewConflict = ref(false);
  const editorId = `period-review:${++nextEditorId}`;
  const draftBaseline = ref('');
  let sourceBaseline: T | null = null;
  let loading = false;
  const dirty = computed(() => draftSignature(review) !== draftBaseline.value);
  const reviewContextOpen = ref(false);
  const savedReview = computed(() => options.findReview(options.start.value));
  const hasSavedReview = computed(() => Boolean(savedReview.value));
  // Clearing an old answer while editing must not unmount its input.
  const previousFields = shallowRef<T>(options.emptyReview(options.start.value));
  const reviewHasContext = computed(() => options.hasContext(previousFields.value));
  const opensOn = computed(() => reviewOpensOn(options.period, options.start.value));
  const today = computed(() => calendar?.today.value ?? todayKey());
  const archived = computed(() => isArchivedReview(options.period, options.start.value, today.value));
  const reviewAvailable = computed(() => !archived.value && (hasSavedReview.value || today.value >= opensOn.value));
  const reviewHint = computed(() => {
    if (archived.value) {
      return 'Этот период доступен только для чтения';
    }
    return reviewAvailable.value ? undefined : `Обзор можно заполнить с ${formatDate(opensOn.value)}`;
  });

  const drafts = useEditorDraft({
    reset: loadReview,
    key: computed(() => editorDraftKey(`${options.period}:${options.start.value}`)),
    value: () => JSON.stringify(review),
    baseline: () => JSON.stringify(sourceBaseline),
    dirty,
    restore(value, baseline) {
      const restored = JSON.parse(value) as T;
      const periodKey = options.period === 'week' ? 'weekStart' : 'monthStart';
      if (!(periodKey in restored) || (restored as unknown as Record<string, unknown>)[periodKey] !== options.start.value) {
        throw new Error('Invalid draft');
      }
      sourceBaseline = JSON.parse(baseline) as T | null;
      Object.assign(review, restored);
    },
  });

  function loadReview() {
    saveResult.value = 'idle';
    loading = true;
    drafts.suspended.value = true;
    const existing = options.findReview(options.start.value);
    sourceBaseline = existing ? plainCopy(existing) : null;
    Object.assign(review, options.emptyReview(options.start.value), existing ? plainCopy(existing) : {});
    draftBaseline.value = draftSignature(review);
    drafts.suspended.value = false;
    if (archived.value) {
      // Mark only the displayed snapshot clean. Keep any stored draft untouched.
      drafts.saved();
    } else {
      drafts.restore();
    }
    previousFields.value = plainCopy(review);
    options.afterLoad?.(review);
    const anchor = window.location.hash;
    reviewContextOpen.value =
      reviewHasContext.value &&
      /^#(week-(result-\d+|highlight-\d+|context|plan|support|obstacle)|month-(mainPattern|support|obstacle|courseChange|focus|plan))$/.test(
        anchor,
      );
    reviewConflict.value = dirty.value && !sameReviewVersion(savedReview.value, sourceBaseline);
    loading = false;
    setSyncEditorDirty(editorId, dirty.value);
  }

  watch(options.start, loadReview, { immediate: true });
  watch(
    dirty,
    (value) => {
      if (value) {
        saveResult.value = 'idle';
      }
      if (!loading) {
        setSyncEditorDirty(editorId, value);
      }
    },
    { flush: 'sync' },
  );
  watch(
    savedReview,
    () => {
      if (reviewSaving.value) {
        return;
      }
      if (!dirty.value) {
        loadReview();
      } else {
        reviewConflict.value = !sameReviewVersion(savedReview.value, sourceBaseline);
      }
    },
    { deep: true, flush: 'sync' },
  );
  function changePeriod(anchor: string) {
    return router.push(reviewPath(options.period, anchor));
  }
  function shiftPeriod(offset: number) {
    void changePeriod(options.period === 'week' ? addDays(options.anchor.value, offset * 7) : addMonths(options.start.value, offset));
  }
  onBeforeUnmount(() => setSyncEditorDirty(editorId, false));
  async function reloadReview() {
    if (await drafts.discard()) {
      loadReview();
    }
  }

  function updateReviewContextOpen(event: Event) {
    reviewContextOpen.value = (event.currentTarget as HTMLDetailsElement).open;
  }

  async function saveReview() {
    if (!reviewAvailable.value || reviewSaving.value) {
      return;
    }
    saveResult.value = 'idle';
    reviewSaving.value = true;
    await drafts.flush();
    if (!reviewAvailable.value || !drafts.currentOwner()) {
      reviewSaving.value = false;
      return;
    }
    drafts.suspended.value = true;
    const savingStart = options.start.value;
    const prepared = plainCopy(review);
    const recordSave = captureReviewSave(prepared, savedReview.value);
    try {
      await options.persistReview(prepared, sourceBaseline, editorDraftKey(`${options.period}:${savingStart}`));
      drafts.saved(JSON.stringify(prepared));
      if (options.start.value === savingStart) {
        sourceBaseline = savedReview.value ? plainCopy(savedReview.value) : prepared;
        draftBaseline.value = draftSignature(prepared);
        reviewConflict.value = false;
        if (!dirty.value) {
          loadReview();
          saveResult.value = 'saved';
          notifySaved(labels.saved);
        }
      }
      recordSave();
    } catch (error) {
      if (error instanceof ReviewChangedError) {
        if (options.start.value === savingStart) {
          reviewConflict.value = true;
          try {
            await store.load();
          } catch {
            /* Keep the local draft on read failure. */
          }
        }
      } else {
        if (options.start.value === savingStart) {
          saveResult.value = 'error';
        }
        notifyUnknownError(error, labels.saveError);
      }
    } finally {
      reviewSaving.value = false;
      drafts.suspended.value = false;
      await drafts.flush();
    }
  }

  async function replaceReview() {
    sourceBaseline = savedReview.value ? plainCopy(savedReview.value) : null;
    await saveReview();
  }

  function loadExport() {
    return buildAiReportPayload(options.period, options.anchor.value, {
      courses: store.courses,
      entries: store.dailyEntries,
      results: store.results,
      lifeEvents: store.lifeEvents,
      reviews: store.weeklyReviews,
      monthlyReviews: store.monthlyReviews,
      settings: store.settings,
    });
  }

  return {
    navigation: {
      previous: () => shiftPeriod(-1),
      next: () => shiftPeriod(1),
      current: () => changePeriod(todayKey()),
    },
    actions: reactive({
      period: options.period,
      saving: reviewSaving,
      result: saveResult,
      conflict: reviewConflict,
      save: saveReview,
      reload: reloadReview,
      replace: replaceReview,
      notice: drafts.notice,
      draftError: drafts.error,
      retryDraft: drafts.flush,
    }),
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
    reviewSaving,
    reviewConflict,
    loadReview,
    replaceReview,
    saveReview,
    savedReview,
    updateReviewContextOpen,
  };
}
