<script setup lang="ts">
import { useAuthStore } from '@/stores/auth';
import { usesProtectedCloud } from '@/services/cloudProtection';
import QuickLine from '@/features/journal/ui/QuickLine.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, type Router } from 'vue-router';
import { captureProductEvent, emitProductEvent } from '@/features/telemetry/productTelemetry';
import { captureDecisionSave, captureReviewSave } from '@/features/reviews/telemetry';
import { firstUsePeriodOptions, recommendedFirstUsePeriod, type FirstUsePeriodOption } from '../period';
import WeeklyReviewJournalLinks from '@/features/reviews/ui/WeeklyReviewJournalLinks.vue';
import WeeklyReviewOverview from '@/features/reviews/ui/WeeklyReviewOverview.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import EyebrowText from '@/shared/ui/typography/EyebrowText.vue';
import { addDays, formatDate, todayKey } from '@/services/dates';
import { plainCopy } from '@/services/plain';
import { useAppStore } from '@/stores/app';
import { emptyWeeklyReview, type FirstUseState, type FirstUseStep, type WeeklyReview } from '@/types';
import { useEditorDraft } from '@/features/editor-drafts/useEditorDraft';
import EditorDraftNotice from '@/features/editor-drafts/EditorDraftNotice.vue';
import { editorDraftKey } from '@/model/editorDraft';
import { setSyncEditorDirty } from '@/features/sync/editing';
import { ReviewChangedError } from '@/features/reviews/version';

const props = withDefaults(defineProps<{ showAvailablePrompt?: boolean; welcome?: boolean; repeat?: boolean }>(), {
  showAvailablePrompt: true,
});
const emit = defineEmits<{ availableHidden: [] }>();

const store = useAppStore();
const auth = useAuthStore();
const privacyAvailable = computed(() => {
  const owner = auth.session?.user.id;
  return import.meta.env.VITE_ENABLE_DIARY_PROTECTION === 'true' && owner && owner !== 'local' && !usesProtectedCloud(owner);
});
const router = getCurrentInstance()?.appContext.config.globalProperties.$router as Router | undefined;
const editRequested = new URL(window.location.href).searchParams.get('first-use') === 'edit';
const saving = ref(false);
const saveError = ref('');
const review = reactive<WeeklyReview>(emptyWeeklyReview(''));
const resultsText = ref('');
const highlightsText = ref('');
const stateContext = ref('');
const support = ref('');
const obstacle = ref('');
const decision = ref('');
const decisionText = ref('');
const ifThenPlan = ref('');
const periodOptions = firstUsePeriodOptions();
const selectedWeekStart = ref(recommendedFirstUsePeriod().weekStart);

const hasPreviousPlan = ref(false);
const firstUse = computed(() => store.settings.firstUse);
const isChoice = computed(
  () =>
    props.welcome ||
    firstUse.value.status === 'not_started' ||
    (firstUse.value.status === 'in_progress' && firstUse.value.lastStep === 'choice'),
);
const availablePromptVisible = computed(
  () => props.showAvailablePrompt && firstUse.value.status === 'available' && store.dailyEntries.length > 0,
);
const isRecovery = computed(() => firstUse.value.status === 'in_progress' && !isChoice.value);
// The replay screen has no answer. Its route guard must never flush an empty
// value into the draft belonging to an unfinished review.
const currentStep = computed(() => (props.repeat ? 'choice' : firstUse.value.lastStep));
const steps = computed<FirstUseStep[]>(() => {
  const { weekStart, lastStep } = firstUse.value;
  // An older session may still have an unfinished answer under this step's draft key.
  if (lastStep === 'state_context' || (weekStart && store.editorDraftByKey(editorDraftKey(`first-use:${weekStart}:state_context`)))) {
    return ['results', 'highlights', 'state_context', 'support_obstacle', 'decision'];
  }
  return ['results', 'highlights', 'support_obstacle', 'decision'];
});
const currentStepIndex = computed(() => steps.value.indexOf(currentStep.value));
const selectedPeriod = computed(() => periodOptions.find((option) => option.weekStart === selectedWeekStart.value) ?? periodOptions[0]!);
const targetWeekStart = computed(() => firstUse.value.weekStart || selectedPeriod.value.weekStart);
const targetPeriodEnd = computed(() => firstUse.value.periodEnd || selectedPeriod.value.periodEnd);
const calendarWeekEnd = computed(() => addDays(targetWeekStart.value, 6));
const periodIsIncomplete = computed(() => targetPeriodEnd.value < calendarWeekEnd.value);
const weekLabel = computed(
  () => `${formatDate(targetWeekStart.value)} — ${formatDate(targetPeriodEnd.value, { day: 'numeric', month: 'long', year: 'numeric' })}`,
);
const meaningfulAnswerCount = computed(
  () =>
    review.results.filter(Boolean).length +
    review.highlights.filter(Boolean).length +
    [review.stateContext, review.support, review.obstacle].filter((value) => value.trim()).length,
);
const currentAnswerIsValid = computed(
  () => currentStep.value !== 'decision' || decision.value !== 'change' || Boolean(decisionText.value.trim()),
);
const answerFields = {
  results: [resultsText],
  highlights: [highlightsText],
  state_context: [stateContext],
  support_obstacle: [support, obstacle],
  decision: [decision, decisionText, ifThenPlan],
  choice: [],
  overview: [],
};
const draftKey = computed(() => editorDraftKey(`first-use:${firstUse.value.weekStart}:${currentStep.value}`));
const answer = () => JSON.stringify(answerFields[currentStep.value].map((field) => field.value));
const answerBaseline = ref('');
let reviewBaseline: WeeklyReview | null = null;
const answerDirty = computed(() => isRecovery.value && currentStepIndex.value >= 0 && answer() !== answerBaseline.value);
const draft = useEditorDraft({
  key: draftKey,
  dirty: answerDirty,
  value: answer,
  baseline: () => answerBaseline.value,
  reset: loadDraft,
  restore(value) {
    const parsed: unknown = JSON.parse(value);
    const fields = answerFields[currentStep.value];
    if (!Array.isArray(parsed) || parsed.length !== fields.length || !parsed.every((item) => typeof item === 'string')) {
      throw new Error('Не удалось прочитать черновик ответа');
    }
    fields.forEach((field, index) => {
      field.value = parsed[index] as string;
    });
  },
});
watch(answerDirty, (dirty) => setSyncEditorDirty('first-use', dirty));
onBeforeUnmount(() => setSyncEditorDirty('first-use', false));

watch(
  () => `${firstUse.value.status}:${firstUse.value.weekStart}:${firstUse.value.periodEnd}:${firstUse.value.lastStep}`,
  () => loadDraft(),
  { immediate: true },
);
watch(
  () => isRecovery.value && currentStep.value === 'overview',
  (visible) => {
    if (visible) {
      emitProductEvent('first_use_overview_viewed', {});
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (editRequested && firstUse.value.status === 'completed' && firstUse.value.weekStart) {
    void reopenRecovery();
  }
});

function lines(value: string) {
  return value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

function periodTitle(option: FirstUsePeriodOption) {
  return option.id === 'current' ? 'Эта неделя' : 'Прошлая неделя';
}

function periodRange(option: FirstUsePeriodOption) {
  return `${formatDate(option.weekStart)} — ${formatDate(option.periodEnd, { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

function periodStatus(option: FirstUsePeriodOption) {
  return option.completed ? 'Завершённая неделя' : `До сегодня · ${option.coveredDays} из 7 дней`;
}

function loadDraft() {
  if (props.repeat || !firstUse.value.weekStart) {
    return;
  }
  draft.suspended.value = true;
  const existing = store.reviewByWeek(firstUse.value.weekStart);
  reviewBaseline = existing ? plainCopy(existing) : null;
  Object.assign(review, emptyWeeklyReview(firstUse.value.weekStart), existing ? plainCopy(existing) : {});
  review.coveredThrough = firstUse.value.periodEnd;
  resultsText.value = review.results.filter(Boolean).join('\n');
  highlightsText.value = review.highlights.filter(Boolean).join('\n');
  stateContext.value = review.stateContext;
  support.value = review.support;
  obstacle.value = review.obstacle;
  if (review.nextLever === 'Продолжить как есть') {
    decision.value = 'continue';
  } else if (review.nextLever === 'Пока без решения') {
    decision.value = 'later';
  } else if (review.nextLever) {
    decision.value = 'change';
  } else {
    decision.value = '';
  }
  decisionText.value = decision.value === 'change' ? review.nextLever : '';
  ifThenPlan.value = review.ifThenPlan;
  answerBaseline.value = answer();
  draft.suspended.value = false;
  draft.restore();
  hasPreviousPlan.value = Boolean(ifThenPlan.value.trim());
}

async function saveFirstUse(next: FirstUseState) {
  const settings = plainCopy(store.settings);
  settings.firstUse = { ...next, updatedAt: new Date().toISOString() };
  await store.saveSettings(settings);
}

async function beginRecovery() {
  const recordStart = captureProductEvent('first_use_started', {});
  saveError.value = '';
  saving.value = true;
  try {
    const weekStart = targetWeekStart.value;
    const periodEnd = targetPeriodEnd.value;
    await saveFirstUse({ status: 'in_progress', weekStart, periodEnd, lastStep: 'results', overviewSeen: false, updatedAt: '' });
    recordStart();
    if (props.repeat) {
      await router?.replace('/today');
    }
  } catch {
    saveError.value = 'Не удалось начать. Попробуйте ещё раз.';
  } finally {
    saving.value = false;
  }
}

async function reopenRecovery() {
  saveError.value = '';
  saving.value = true;
  try {
    await saveFirstUse({
      status: 'in_progress',
      weekStart: firstUse.value.weekStart,
      periodEnd: firstUse.value.periodEnd,
      lastStep: 'results',
      overviewSeen: true,
      updatedAt: '',
    });
  } catch {
    saveError.value = 'Не удалось открыть ответы. Попробуйте ещё раз.';
  } finally {
    saving.value = false;
  }
}

async function continueWithToday(destination: 'today' | 'guide' | 'remember' = 'today') {
  saveError.value = '';
  saving.value = true;
  try {
    const preserveReview = props.repeat && firstUse.value.status === 'in_progress';
    if (!props.repeat || firstUse.value.status === 'not_started' || (firstUse.value.status === 'available' && !firstUse.value.updatedAt)) {
      await saveFirstUse({ status: 'available', weekStart: '', periodEnd: '', lastStep: 'choice', overviewSeen: false, updatedAt: '' });
    }
    const day = preserveReview ? '/today?first-use=day' : '/today';
    if (destination === 'guide') {
      await router?.replace(day + (preserveReview ? '&' : '?') + 'guide=start');
    } else if (destination === 'remember') {
      await router?.replace({ path: '/today', query: { 'first-use': 'remember', date: addDays(todayKey(), -1) } });
    } else if (props.repeat) {
      await router?.replace(day);
    }
  } catch {
    saveError.value = 'Не удалось сохранить выбор. Попробуйте ещё раз.';
  } finally {
    saving.value = false;
  }
}

async function dismiss() {
  saveError.value = '';
  saving.value = true;
  try {
    await saveFirstUse({ status: 'dismissed', weekStart: '', periodEnd: '', lastStep: 'choice', overviewSeen: false, updatedAt: '' });
  } catch {
    saveError.value = 'Не удалось сохранить выбор. Попробуйте ещё раз.';
  } finally {
    saving.value = false;
  }
}

function hideAvailablePrompt() {
  emit('availableHidden');
}

function applyCurrentAnswer() {
  if (currentStep.value === 'results') {
    review.results = lines(resultsText.value);
  }
  if (currentStep.value === 'highlights') {
    review.highlights = lines(highlightsText.value);
  }
  if (currentStep.value === 'state_context') {
    review.stateContext = stateContext.value.trim();
  }
  if (currentStep.value === 'support_obstacle') {
    review.support = support.value.trim();
    review.obstacle = obstacle.value.trim();
  }
  if (currentStep.value === 'decision') {
    let nextLever = '';
    if (decision.value === 'continue') {
      nextLever = 'Продолжить как есть';
    } else if (decision.value === 'later') {
      nextLever = 'Пока без решения';
    } else if (decision.value === 'change') {
      nextLever = decisionText.value.trim();
    }
    review.nextLever = nextLever;
    review.ifThenPlan = ifThenPlan.value.trim();
  }
}

async function moveTo(nextStep: FirstUseStep, saveAnswer: boolean) {
  saveError.value = '';
  saving.value = true;
  try {
    if (saveAnswer) {
      await draft.flush();
      applyCurrentAnswer();
      const recordDecision = captureDecisionSave(review, store.reviewByWeek(review.weekStart));
      await store.saveReview(plainCopy(review), reviewBaseline, draftKey.value);
      reviewBaseline = plainCopy(store.reviewByWeek(review.weekStart) ?? review);
      answerBaseline.value = answer();
      draft.saved();
      recordDecision();
    } else if (!(await draft.flush())) {
      saveError.value = 'Не удалось сохранить черновик. Повторите попытку перед переходом.';
      return;
    }
    await saveFirstUse({
      status: 'in_progress',
      weekStart: firstUse.value.weekStart,
      periodEnd: firstUse.value.periodEnd,
      lastStep: nextStep,
      overviewSeen: nextStep === 'overview' || firstUse.value.overviewSeen,
      updatedAt: '',
    });
  } catch (error) {
    if (error instanceof ReviewChangedError) {
      saveError.value = 'Обзор изменился. Ответ сохранён в черновике. Обновите страницу, чтобы открыть свежий обзор.';
    } else {
      saveError.value = 'Не удалось сохранить ответ. Он остался на экране — попробуйте ещё раз.';
    }
  } finally {
    saving.value = false;
  }
}

function nextStep() {
  if (currentStep.value === 'decision') {
    return 'overview';
  }
  const index = currentStepIndex.value;
  return steps.value[index + 1] ?? 'overview';
}

function previousStep() {
  if (currentStep.value === 'overview') {
    return 'decision';
  }
  const index = currentStepIndex.value;
  return index <= 0 ? 'choice' : steps.value[index - 1]!;
}

async function completeRecovery() {
  const recordComplete = captureProductEvent('first_use_completed', {});
  const recordReview = captureReviewSave(review, store.reviewByWeek(review.weekStart));
  saveError.value = '';
  saving.value = true;
  try {
    const weekStart = firstUse.value.weekStart;
    await store.saveReview(plainCopy(review), reviewBaseline);
    await saveFirstUse({
      status: 'completed',
      weekStart,
      periodEnd: firstUse.value.periodEnd,
      lastStep: 'overview',
      overviewSeen: true,
      updatedAt: '',
    });
    recordComplete();
    recordReview();
    if (router) {
      await router.push({ path: '/week', query: { week: weekStart }, hash: '#first-use-overview' });
    }
  } catch {
    saveError.value = 'Не удалось завершить обзор. Ответы остались на экране — попробуйте ещё раз.';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section
    v-if="editRequested && firstUse.status === 'completed'"
    class="first-use-card first-use-card--choice"
    aria-labelledby="first-use-edit-title"
  >
    <div>
      <EyebrowText tag="p">Сохранённые ответы</EyebrowText>
      <h2 id="first-use-edit-title">Открываем сохранённые ответы</h2>
      <p>Вы сможете пройти по тем же вопросам и исправить нужные пункты.</p>
    </div>
    <div v-if="saveError" class="first-use-card__actions">
      <ActionButton variant="primary" type="button" :disabled="saving" @click="reopenRecovery">Попробовать ещё раз</ActionButton>
    </div>
    <p v-if="saveError" class="first-use-card__error" role="alert">{{ saveError }}</p>
  </section>

  <section v-else-if="isChoice" class="first-use-card first-use-card--choice" aria-labelledby="first-use-choice-title">
    <div>
      <h2 id="first-use-choice-title">{{ repeat ? 'С чего начнём?' : 'Что запомнилось за последние дни?' }}</h2>
      <p v-if="!repeat">Подойдёт и обычный день. Можно писать, когда хочется.</p>
      <details v-if="!repeat && privacyAvailable" class="first-use-privacy">
        <summary>Как защищены мои записи?</summary>
        <p>
          По умолчанию облачная копия хранится без сквозного шифрования. Вы можете включить его до первой записи. Тогда для чтения дневника
          на новом устройстве понадобится отдельный пароль или код восстановления.
        </p>
        <RouterLink to="/settings#cloud-settings">Защитить дневник</RouterLink>
      </details>
      <QuickLine v-if="!repeat" @busy="saving = $event">
        <button class="first-use-card__text-button" type="button" :disabled="saving" @click="continueWithToday()">Пока пропустить</button>
      </QuickLine>
      <button v-else class="first-use-card__text-button" type="button" :disabled="saving" @click="continueWithToday()">
        Начать с сегодняшнего дня
      </button>
      <details class="first-use-help" :open="repeat">
        <summary>Другие способы начать</summary>
        <button
          v-if="repeat || firstUse.status !== 'in_progress'"
          class="first-use-card__text-button"
          type="button"
          :disabled="saving"
          @click="continueWithToday('remember')"
        >
          Вспомнить последние дни
        </button>
        <button class="first-use-card__text-button" type="button" :disabled="saving" @click="continueWithToday('guide')">
          Познакомиться с дневником
        </button>
        <RouterLink v-if="repeat && firstUse.status === 'in_progress'" to="/today">Продолжить начатый обзор</RouterLink>
        <details
          v-else-if="!repeat || firstUse.status !== 'completed'"
          class="first-use-retrospective"
          :open="firstUse.status === 'in_progress'"
        >
          <summary>Вспомнить недавнюю неделю</summary>
          <p>Выберите период. Точные цифры и записи за каждый день не нужны.</p>
          <div class="first-use-periods" role="radiogroup" aria-label="Период первого обзора">
            <button
              v-for="option in periodOptions"
              :key="option.id"
              type="button"
              role="radio"
              :aria-checked="selectedWeekStart === option.weekStart"
              @click="selectedWeekStart = option.weekStart"
            >
              <span>
                <strong>{{ periodTitle(option) }}</strong>
                <small>{{ periodRange(option) }}</small>
              </span>
              <em>{{ option.recommended ? `Советуем · ${periodStatus(option)}` : periodStatus(option) }}</em>
            </button>
          </div>
          <ActionButton variant="secondary" type="button" :disabled="saving" @click="beginRecovery">
            {{ firstUse.status === 'in_progress' ? 'Продолжить' : 'Начать обзор' }}
          </ActionButton>
        </details>
      </details>
    </div>
    <p v-if="saveError" class="first-use-card__error" role="alert">{{ saveError }}</p>
  </section>

  <section v-else-if="availablePromptVisible" class="first-use-card first-use-card--available" aria-label="Первый обзор недели">
    <details>
      <summary>Вспомнить недавнюю неделю?</summary>
      <div>
        <p>Выберите неделю и ответьте на несколько вопросов о её событиях и делах.</p>
        <div class="first-use-periods first-use-periods--compact" role="radiogroup" aria-label="Период первого обзора">
          <button
            v-for="option in periodOptions"
            :key="option.id"
            type="button"
            role="radio"
            :aria-checked="selectedWeekStart === option.weekStart"
            @click="selectedWeekStart = option.weekStart"
          >
            <span>
              <strong>{{ periodTitle(option) }}</strong>
              <small>{{ periodRange(option) }}</small>
            </span>
            <em>{{ option.recommended ? `Советуем · ${periodStatus(option)}` : periodStatus(option) }}</em>
          </button>
        </div>
      </div>
      <div class="first-use-card__actions">
        <ActionButton variant="secondary" class="context-action" type="button" :disabled="saving" @click="beginRecovery"
          >Открыть обзор</ActionButton
        >
        <button class="first-use-card__text-button" type="button" @click="hideAvailablePrompt">Не сейчас</button>
        <button class="first-use-card__text-button" type="button" :disabled="saving" @click="dismiss">Больше не показывать</button>
      </div>
      <p v-if="saveError" class="first-use-card__error" role="alert">{{ saveError }}</p>
    </details>
  </section>

  <section v-else-if="isRecovery" class="first-use-card first-use-recovery" aria-labelledby="first-use-step-title">
    <header class="first-use-recovery__header">
      <div>
        <EyebrowText tag="p">{{ currentStep === 'overview' ? 'Ваш обзор' : `Шаг ${currentStepIndex + 1} из ${steps.length}` }}</EyebrowText>
        <span>{{ weekLabel }}{{ periodIsIncomplete ? ' · до сегодняшнего дня' : '' }}</span>
      </div>
      <div v-if="currentStep !== 'overview'" class="first-use-recovery__progress" aria-hidden="true">
        <i :style="{ width: `${((currentStepIndex + 1) / steps.length) * 100}%` }"></i>
      </div>
    </header>

    <div v-if="currentStep === 'results'" class="first-use-recovery__step">
      <h2 id="first-use-step-title">Что вам удалось закончить или получить?</h2>
      <p>Подойдут и большие результаты, и небольшие сделанные дела.</p>
      <FormFieldLabel for="first-use-results">По одному пункту в строке</FormFieldLabel>
      <textarea
        id="first-use-results"
        v-model="resultsText"
        rows="5"
        :disabled="saving"
        placeholder="Например: закончил черновик презентации"
      ></textarea>
    </div>

    <div v-else-if="currentStep === 'highlights'" class="first-use-recovery__step">
      <h2 id="first-use-step-title">Что важного произошло?</h2>
      <p>События, решения, мысли или разговоры, которые хочется помнить.</p>
      <FormFieldLabel for="first-use-highlights">По одному пункту в строке</FormFieldLabel>
      <textarea id="first-use-highlights" v-model="highlightsText" rows="5" :disabled="saving"></textarea>
    </div>

    <div v-else-if="currentStep === 'state_context'" class="first-use-recovery__step">
      <h2 id="first-use-step-title">Незавершённый обзор</h2>
      <FormFieldLabel for="first-use-state">Что влияло на неделю</FormFieldLabel>
      <textarea id="first-use-state" v-model="stateContext" :disabled="saving" rows="5"></textarea>
    </div>

    <div v-else-if="currentStep === 'support_obstacle'" class="first-use-recovery__step">
      <h2 id="first-use-step-title">Что помогало, а что мешало?</h2>
      <p>Оба ответа необязательны.</p>
      <div class="first-use-recovery__paired-fields">
        <label>
          <FormFieldLabel tag="span">Что помогало</FormFieldLabel>
          <textarea v-model="support" rows="4" :disabled="saving" placeholder="Например: прогулки и свободный вечер"></textarea>
        </label>
        <label>
          <FormFieldLabel tag="span">Что мешало</FormFieldLabel>
          <textarea v-model="obstacle" rows="4" :disabled="saving" placeholder="Например: плохой сон"></textarea>
        </label>
      </div>
    </div>

    <div v-else-if="currentStep === 'decision'" class="first-use-recovery__step">
      <h2 id="first-use-step-title">Что хотите делать дальше?</h2>
      <p>Можно продолжить как есть, попробовать одно изменение или пока ничего не решать.</p>
      <div class="first-use-recovery__choices" aria-label="Решение после обзора">
        <button type="button" :disabled="saving" :aria-pressed="decision === 'continue'" @click="decision = 'continue'">
          Продолжить как есть
        </button>
        <button type="button" :disabled="saving" :aria-pressed="decision === 'change'" @click="decision = 'change'">Что-то изменить</button>
        <button type="button" :disabled="saving" :aria-pressed="decision === 'later'" @click="decision = 'later'">Пока без решения</button>
      </div>
      <template v-if="decision === 'change'">
        <FormFieldLabel for="first-use-decision">Какое одно изменение хотите попробовать?</FormFieldLabel>
        <textarea id="first-use-decision" v-model="decisionText" rows="3" :disabled="saving"></textarea>
        <p class="first-use-recovery__field-note">
          В следующем обзоре этот ответ появится как ваше прошлое решение — так будет проще посмотреть, что получилось.
        </p>
        <p v-if="!currentAnswerIsValid" class="first-use-recovery__hint">Напишите одно изменение или выберите другой вариант.</p>
      </template>
      <template v-if="hasPreviousPlan">
        <FormFieldLabel for="first-use-plan">Мой план</FormFieldLabel>
        <textarea id="first-use-plan" v-model="ifThenPlan" :disabled="saving" rows="3"></textarea>
      </template>
    </div>

    <div v-else class="first-use-recovery__step first-use-overview">
      <h2 id="first-use-step-title">Ваш обзор недели</h2>
      <p>Ваш обзор сохранён. Позже его можно дополнить.</p>
      <p v-if="periodIsIncomplete" class="first-use-overview__coverage">
        Обзор собран по {{ formatDate(targetPeriodEnd, { day: 'numeric', month: 'long' }) }}. Неделя ещё идёт — позже её можно дополнить.
      </p>
      <WeeklyReviewOverview :review="review" />
      <WeeklyReviewJournalLinks :review="review" />

      <p v-if="meaningfulAnswerCount < 2" class="first-use-overview__empty">Можно добавить событие, которое хочется запомнить.</p>
    </div>

    <EditorDraftNotice :notice="draft.notice.value" :error="draft.error.value" @retry="draft.flush" />
    <footer class="first-use-recovery__footer">
      <ActionButton variant="secondary" type="button" :disabled="saving" @click="moveTo(previousStep(), currentStep !== 'overview')">
        {{ currentStep === 'overview' ? 'Исправить ответы' : 'Назад' }}
      </ActionButton>
      <div v-if="currentStep !== 'overview'">
        <button class="first-use-card__text-button" type="button" :disabled="saving" @click="moveTo(nextStep(), false)">Пропустить</button>
        <ActionButton variant="primary" type="button" :disabled="saving || !currentAnswerIsValid" @click="moveTo(nextStep(), true)">
          Продолжить
        </ActionButton>
      </div>
      <div v-else>
        <button class="first-use-card__text-button" type="button" :disabled="saving" @click="continueWithToday()">
          Вернуться к сегодняшнему дню
        </button>
        <ActionButton variant="primary" type="button" :disabled="saving || meaningfulAnswerCount < 2" @click="completeRecovery">
          Готово
        </ActionButton>
      </div>
    </footer>
    <p v-if="saveError" class="first-use-card__error" role="alert">{{ saveError }}</p>
  </section>
</template>

<style scoped src="./FirstUseRecovery.css"></style>
