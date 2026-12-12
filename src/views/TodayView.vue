<script setup lang="ts">
import TodayFollowUps from '@/features/daily-entry/ui/TodayFollowUps.vue';
import TodayWeeklyPlan from '@/features/daily-entry/ui/TodayWeeklyPlan.vue';
import ReviewInvitations from '@/features/reviews/ui/ReviewInvitations.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { RouterLink } from 'vue-router';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import DataNote from '@/shared/ui/content/DataNote.vue';
import { computed, ref } from 'vue';
import AiAnalysisNudge from '../features/analysis/ui/AiAnalysisNudge.vue';
import CurrentGoalDialog from '../features/daily-entry/ui/CurrentGoalDialog.vue';
import { resolveTodayContextCue } from '../features/daily-entry/contextCue';
import TodayHeaderTools from '../features/daily-entry/ui/TodayHeaderTools.vue';
import WeightField from '../features/daily-entry/ui/WeightField.vue';
import { useDailyBlocksDisclosure } from '../features/daily-entry/useDailyBlocksDisclosure';
import { useCurrentGoalDialog } from '../features/daily-entry/useCurrentGoalDialog';
import { useTodayContext } from '../features/daily-entry/useTodayContext';
import FirstUseRecovery from '../features/first-use/ui/FirstUseRecovery.vue';
import { isFirstUsePrimary } from '../features/first-use/priority';
import PwaInstallNudge from '../features/pwa/ui/PwaInstallNudge.vue';
import JournalQuickCapture from '../features/journal/ui/JournalQuickCapture.vue';
import FormCardHeading from '../shared/ui/forms/FormCardHeading.vue';
import TodaySaveAction from '@/features/daily-entry/ui/TodaySaveAction.vue';
import DailyBlockLayout from '@/features/daily-entry/ui/DailyBlockLayout.vue';
import { useReviewReminders } from '@/features/reviews/useReviewReminders';
import { recommendedFirstUsePeriod } from '@/features/first-use/period';
import FormFieldLabel from '../shared/ui/forms/FormFieldLabel.vue';
import FormDisclosure from '../shared/ui/forms/FormDisclosure.vue';
import FormHint from '../shared/ui/forms/FormHint.vue';
import FormRow from '../shared/ui/forms/FormRow.vue';
import DateInput from '../shared/ui/forms/DateInput.vue';
import PageHeading from '../shared/ui/layout/PageHeading.vue';
import TodayWorkspace from '@/features/self-reminders/ui/TodayWorkspace.vue';
import TodayPrinciplesDisclosure from '@/features/self-reminders/ui/TodayPrinciplesDisclosure.vue';
import EyebrowText from '../shared/ui/typography/EyebrowText.vue';
import ChipGroup from '../shared/ui/forms/ChipGroup.vue';
import DurationInput from '../shared/ui/forms/DurationInput.vue';
import ScalePicker from '../shared/ui/forms/ScalePicker.vue';
import TodayExperimentEntry from '@/features/experiments/ui/TodayExperimentEntry.vue';
import EmptyChoiceButton from '@/features/daily-entry/ui/EmptyChoiceButton.vue';
import { useDailyEntryForm } from '../features/daily-entry/useDailyEntryForm';
import { useAppStore } from '../stores/app';
import { notifyUnknownError } from '../services/notifications';
import { formatDate } from '../services/dates';
import {
  actionDirectionEntryOptions,
  activityOptions,
  careerOptions,
  careerEntryOptions,
  experimentAppliesToDate,
  contextFactorOptions,
  contextFactorEntryOptions,
  legacyContextFactorOptions,
  legacyActivityOptions,
  legacyCareerOptions,
  lifeAreaOptions,
  nutritionOptions,
  specialDayOptions,
  type ActionDirectionId,
  type ActivityId,
  type CareerState,
  type DailyEntry,
  type DailyRecordedFieldId,
  type LifeAreaId,
  type NutritionState,
} from '../types';

const props = defineProps<{ initialHash?: string }>();
const store = useAppStore();
const entryDateInput = ref<InstanceType<typeof DateInput>>();
const firstUsePromptHidden = ref(false);
const pwaNudgeAvailable = ref(false);
const { goalDialogOpen, goalSaving, openCurrentGoalDialog, closeCurrentGoalDialog, saveCurrentGoal, removeCurrentGoal } =
  useCurrentGoalDialog(store);
const {
  selectedDate,
  localToday,
  isToday,
  sleepDurationMinutes,
  timeInBedDurationMinutes,
  weightKg,
  validationError,
  form,
  hasSavedEntry,
  isDirty,
  entryChangeNotice,
  draftConflict,
  saveButtonText,
  saveButtonDisabled,
  changeSelectedDate,
  selectDate,
  resolveDraftConflict,
  save,
} = useDailyEntryForm(store);
useDailyBlocksDisclosure(validationError);
const invitations = useReviewReminders();

const selectedDateLabel = computed(() => selectedDate.value.split('-').reverse().join('.'));

const careerItems = computed(() => {
  return [
    ...new Map(
      [
        ...careerEntryOptions,
        ...store.settings.customCareerOptions.filter((option) => !option.archived || form.careerStates.includes(option.id)),
        ...[...careerOptions, ...legacyCareerOptions].filter((option) => form.careerStates.includes(option.id)),
      ].map((option) => [option.id, option]),
    ).values(),
  ];
});
const activityItems = computed(() => {
  const configured = [
    ...activityOptions.filter((option) => !store.settings.hiddenActivityIds.includes(option.id)),
    ...store.settings.customActivityOptions.filter((option) => !option.archived),
  ];
  const configuredIds = new Set(configured.map((option) => option.id));
  const historical = Array.from(
    new Map(
      [...activityOptions, ...legacyActivityOptions, ...store.settings.customActivityOptions].map((option) => [option.id, option]),
    ).values(),
  ).filter((option) => form.activities.includes(option.id) && !configuredIds.has(option.id));
  return [...configured, ...historical];
});
const contextFactorItems = computed(() => {
  const configured = [
    ...contextFactorEntryOptions.filter((option) => !store.settings.hiddenContextFactorIds.includes(option.id)),
    ...store.settings.customContextFactorOptions.filter((option) => !option.archived),
  ];
  const configuredIds = new Set(configured.map((option) => option.id));
  const historical = Array.from(
    new Map(
      [...contextFactorOptions, ...legacyContextFactorOptions, ...store.settings.customContextFactorOptions].map((option) => [
        option.id,
        option,
      ]),
    ).values(),
  ).filter((option) => form.contextFactors.includes(option.id) && !configuredIds.has(option.id));
  return [...configured, ...historical];
});
const actionDirectionItems = computed(() =>
  form.actionDirection === 'recovery'
    ? [...actionDirectionEntryOptions, { id: 'recovery' as const, label: 'Восстановление (старая отметка)', icon: '◌' }]
    : actionDirectionEntryOptions,
);
const lifeAreaItems = computed(() => [...lifeAreaOptions, ...store.settings.customLifeAreaOptions]);
const activeLifeOptions = computed(() => lifeAreaItems.value.filter((option) => store.settings.activeLifeAreas.includes(option.id)));
const dailyLifeAreaItems = computed(() => [
  ...activeLifeOptions.value,
  ...lifeAreaItems.value.filter(
    (option) => form.lifeAreas.includes(option.id) && !activeLifeOptions.value.some((active) => active.id === option.id),
  ),
]);
const isFirstEntry = computed(() => store.loaded && store.dailyEntries.length === 0);
const firstUseEditRequested = new URL(window.location.href).searchParams.get('first-use') === 'edit';
const opensDayNote = computed(() => props.initialHash === '#day-note');
const showDailyNote = computed(() => store.settings.showDailyNote || opensDayNote.value);
const firstUseTakesPriority = computed(
  () => isToday.value && !opensDayNote.value && isFirstUsePrimary(store.settings.firstUse, firstUseEditRequested),
);
const displayedFocusTitle = computed(() => (hasSavedEntry.value ? form.focusTitle : form.focusTitle || store.settings.activeFocusTitle));
const displayedFocusOutcomeCriterion = computed(() =>
  hasSavedEntry.value ? form.focusOutcomeCriterion : form.focusOutcomeCriterion || store.settings.focusOutcomeCriterion,
);
const displayedFocusReviewDate = computed(() =>
  hasSavedEntry.value ? form.focusReviewDate : form.focusReviewDate || store.settings.focusReviewDate,
);
const displayedExternalEvidenceCriterion = computed(() =>
  hasSavedEntry.value ? form.externalEvidenceCriterion : form.externalEvidenceCriterion || store.settings.externalEvidenceCriterion,
);
const displayedNutritionCriterion = computed(() =>
  hasSavedEntry.value ? form.nutritionCriterion : form.nutritionCriterion || store.settings.nutritionGoalCriterion,
);
const hasSelectedFocus = computed(() => Boolean(displayedFocusTitle.value.trim()));
const hasRecordedGoalAction = computed(() => form.recordedFields.includes('actionDirection'));
const showGoalActionChoices = computed(() => hasSelectedFocus.value || hasRecordedGoalAction.value);
const showLifeAreas = computed(() => activeLifeOptions.value.length > 0 || form.lifeAreas.length > 0 || form.lifeAreasRecorded);
const { currentWeeklyPlan, showAiAnalysisNudge, yesterday, yesterdayMissing } = useTodayContext(store, isToday);
const experimentAppliesToSelectedDate = computed(() => {
  return experimentAppliesToDate(store.settings.experiment, selectedDate.value);
});
const suggestedWeek = computed(() => recommendedFirstUsePeriod(localToday.value).weekStart);
const offerFirstWeek = computed(
  () =>
    isToday.value &&
    !opensDayNote.value &&
    store.settings.firstUse.status === 'available' &&
    store.dailyEntries.length > 0 &&
    !firstUsePromptHidden.value &&
    !invitations?.reminders.value.some((item) => item.period === 'week') &&
    invitations?.dismissed.value.week !== suggestedWeek.value &&
    !store.reviewByWeek(suggestedWeek.value),
);
const activeContextCue = computed(() =>
  resolveTodayContextCue({
    firstUse: offerFirstWeek.value,
    recovery: yesterdayMissing.value,
    plan: isToday.value && Boolean(currentWeeklyPlan.value.decision || currentWeeklyPlan.value.plan),
    pwa: isToday.value && pwaNudgeAvailable.value,
    ai: showAiAnalysisNudge.value,
  }),
);

async function dismissAiAnalysisNudge() {
  try {
    await store.saveSettings({ ...store.settings, aiAnalysisNudgeDismissed: true });
  } catch (error) {
    notifyUnknownError(error, 'Не удалось скрыть подсказку');
  }
}

function fillYesterday() {
  changeSelectedDate(yesterday.value);
}

function setContextFactors(value: string | string[] | null) {
  form.contextFactors = Array.isArray(value) ? (value as DailyEntry['contextFactors']) : [];
  form.contextFactorsRecorded = true;
  markRecorded('contextFactors');
}

function setActivities(value: string | string[] | null) {
  form.activities = Array.isArray(value) ? (value as ActivityId[]) : [];
  form.activitiesRecorded = true;
  markRecorded('activities');
}

function setLifeAreas(value: string | string[] | null) {
  form.lifeAreas = Array.isArray(value) ? (value as LifeAreaId[]) : [];
  form.lifeAreasRecorded = true;
  markRecorded('lifeAreas');
}

function setCareerStates(value: string | string[] | null) {
  form.careerStates = Array.isArray(value) ? (value as CareerState[]) : [];
  form.careerState = form.careerStates[0] ?? null;
  markRecorded('careerStates');
}

function setActionDirection(value: string | string[] | null) {
  form.actionDirection = typeof value === 'string' ? (value as ActionDirectionId) : null;
  if (form.actionDirection) {
    markRecorded('actionDirection');
  } else {
    unmarkRecorded('actionDirection');
  }
}

function setNoActionDirection() {
  form.actionDirection = null;
  form.actionNote = '';
  markRecorded('actionDirection');
}

function setNutritionState(value: string | string[] | null) {
  form.nutritionState = typeof value === 'string' ? (value as NutritionState) : null;
  if (form.nutritionState) {
    markRecorded('nutritionState');
  } else {
    unmarkRecorded('nutritionState');
  }
}

function markRecorded(field: DailyRecordedFieldId) {
  if (!form.recordedFields.includes(field)) {
    form.recordedFields.push(field);
  }
}

function unmarkRecorded(field: DailyRecordedFieldId) {
  form.recordedFields = form.recordedFields.filter((item) => item !== field);
}

function openEntryDatePicker() {
  const input = entryDateInput.value?.element;
  if (!input) {
    return;
  }
  if (typeof input.showPicker === 'function') {
    input.showPicker();
  } else {
    input.click();
  }
}
</script>

<template>
  <TodayWorkspace v-slot="{ principles }">
    <PageHeading :class="{ 'page-heading--historical': !isToday }">
      <div>
        <EyebrowText>Ежедневная запись</EyebrowText>
        <h1>{{ isToday ? 'Сегодня' : formatDate(selectedDate, { day: 'numeric', month: 'long', weekday: 'long' }) }}</h1>
      </div>
      <div class="entry-date-picker">
        <span class="entry-date-control">
          <button class="entry-date-control__trigger" type="button" aria-label="Выбрать дату записи" @click="openEntryDatePicker">
            <span aria-hidden="true">{{ selectedDateLabel }}</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
            </svg>
          </button>
          <DateInput
            ref="entryDateInput"
            :display-value="selectedDate"
            :max="localToday"
            tabindex="-1"
            aria-hidden="true"
            aria-label="Дата записи"
            @click.stop
            @change="selectDate"
          />
        </span>
        <TodayHeaderTools v-if="!firstUseTakesPriority" :show-settings="!isFirstEntry" :show-experiments="isToday" />
        <button
          v-if="!firstUseTakesPriority && activeContextCue === 'recovery'"
          class="yesterday-recovery"
          type="button"
          aria-label="Добавить запись за вчера"
          @click="fillYesterday"
        >
          Записать вчера
        </button>
      </div>
    </PageHeading>

    <FirstUseRecovery v-if="firstUseTakesPriority" />
    <ReviewInvitations v-if="firstUseTakesPriority" />
    <JournalQuickCapture v-if="!firstUseTakesPriority && (!isFirstEntry || !showDailyNote)" :selected-date="selectedDate" />

    <section v-if="!firstUseTakesPriority && draftConflict" class="entry-change-notice draft-conflict-notice" role="alert">
      <div>
        <strong>Черновик и сохранённая запись отличаются</strong>
        <p>Выберите локальный черновик или другую сохранённую версию. До выбора запись нельзя сохранить.</p>
      </div>
      <div class="goal-dialog__actions">
        <ActionButton variant="secondary" type="button" @click="resolveDraftConflict(false)">Оставить сохранённую</ActionButton>
        <ActionButton variant="primary" type="button" @click="resolveDraftConflict(true)">Продолжить с черновиком</ActionButton>
      </div>
    </section>

    <form v-if="!firstUseTakesPriority" class="checkin-grid" :class="{ 'checkin-grid--dirty': isDirty }" @submit.prevent="save">
      <SurfaceCard v-if="showDailyNote" id="day-note" kind="form" class="form-card--daily-summary form-card--wide">
        <FormCardHeading icon="note">
          <div>
            <h2>Заметка дня</h2>
            <p v-if="isFirstEntry">Что сегодня произошло или что вы заметили — даже если день был обычным.</p>
          </div>
          <RouterLink v-if="isFirstEntry" class="card-settings-link" to="/settings#daily-blocks">Настроить блоки</RouterLink>
        </FormCardHeading>
        <textarea
          v-model="form.importantFact"
          aria-label="Заметка дня"
          rows="2"
          maxlength="240"
          placeholder="Например: после прогулки стало легче собраться с мыслями"
        ></textarea>
      </SurfaceCard>
      <TodayWeeklyPlan v-if="isToday" v-bind="currentWeeklyPlan" :hash="initialHash" />
      <TodayPrinciplesDisclosure v-if="principles.length" :principles="principles" />
      <TodayFollowUps v-if="isToday" :today="localToday" @review-goal="openCurrentGoalDialog" />
      <ReviewInvitations v-if="isToday" />
      <FirstUseRecovery v-if="activeContextCue === 'first-use'" @available-hidden="firstUsePromptHidden = true" />
      <DailyBlockLayout :active="store.settings.activeDailyBlocks" :life-areas="showLifeAreas">
        <template #sleep>
          <SurfaceCard id="sleep" kind="form" class="form-card--sleep form-card--wide">
            <FormCardHeading icon="sleep" tone="purple">
              <div>
                <h2>Сон и состояние</h2>
                <p v-if="isFirstEntry">Сон перед этой датой и сколько сил было в этот день.</p>
              </div>
              <RouterLink class="card-settings-link" to="/settings#daily-blocks">Настроить</RouterLink>
            </FormCardHeading>
            <FormHint>Время в кровати посчитается по времени отбоя и подъёма. «Примерно спал» — ваша оценка самого сна.</FormHint>
            <div class="sleep-field-grid">
              <div class="sleep-timing-field">
                <FormFieldLabel for="bedtime">Лёг спать</FormFieldLabel>
                <input id="bedtime" v-model="form.bedtime" type="time" />
              </div>
              <div class="sleep-timing-field">
                <FormFieldLabel for="wake-time">Встал</FormFieldLabel>
                <input id="wake-time" v-model="form.wakeTime" type="time" />
              </div>
              <div>
                <FormFieldLabel for="sleep-hours">Примерно спал</FormFieldLabel>
                <DurationInput id="sleep-hours" v-model="sleepDurationMinutes" :max-hours="16" />
              </div>
              <div>
                <FormFieldLabel for="time-in-bed-hours">В кровати</FormFieldLabel>
                <DurationInput id="time-in-bed-hours" v-model="timeInBedDurationMinutes" :max-hours="18" />
              </div>
            </div>
            <FormRow>
              <ScalePicker v-model="form.sleepQuality" class="form-control" label="Качество сна" low-label="плохо" high-label="хорошо" />
              <ScalePicker v-model="form.energy" class="form-control" label="Энергия за день" low-label="нет сил" high-label="много сил" />
            </FormRow>
            <p v-if="validationError?.field === 'sleep-hours'" class="field-error" role="alert">{{ validationError.message }}</p>
          </SurfaceCard>
        </template>
        <template #context>
          <SurfaceCard id="day-conditions" kind="form" class="form-card--context form-card--wide">
            <FormCardHeading icon="context" tone="orange">
              <div>
                <h2>Что могло повлиять на день</h2>
                <p v-if="isFirstEntry">Например: шум, поздний кофе или помощь близких.</p>
              </div>
              <RouterLink class="card-settings-link" to="/settings#context-options">Настроить</RouterLink>
            </FormCardHeading>
            <div class="factor-block">
              <FormFieldLabel>Что из этого было сегодня?</FormFieldLabel>
              <ChipGroup
                :model-value="form.contextFactors"
                :options="contextFactorItems"
                multiple
                @update:model-value="setContextFactors"
              />
              <EmptyChoiceButton :selected="form.contextFactorsRecorded && !form.contextFactors.length" @click="setContextFactors([])">
                Ничего из списка
              </EmptyChoiceButton>
            </div>
            <FormFieldLabel for="context-note">Короткое пояснение</FormFieldLabel>
            <textarea
              id="context-note"
              v-model="form.contextNote"
              rows="3"
              maxlength="400"
              placeholder="Например: поздний кофе, тревога, шум, перегруз или частые пробуждения"
            ></textarea>
            <div class="context-special-day">
              <FormFieldLabel>Необычный день</FormFieldLabel>
              <FormHint>Эта отметка помогает не смешивать особые обстоятельства с обычными днями.</FormHint>
              <ChipGroup v-model="form.specialDay" :options="specialDayOptions" allow-clear />
              <template v-if="form.specialDay">
                <FormFieldLabel for="special-day-note">Короткое уточнение</FormFieldLabel>
                <input
                  id="special-day-note"
                  v-model="form.specialDayNote"
                  type="text"
                  maxlength="120"
                  placeholder="Например: перелёт, простуда, дедлайн или семейное событие"
                />
              </template>
            </div>
          </SurfaceCard>
        </template>
        <template #goal>
          <div v-if="showGoalActionChoices" class="checkin-group-heading">
            <span>Текущая цель</span>
          </div>
          <SurfaceCard
            v-if="showGoalActionChoices"
            id="goal-actions"
            kind="form"
            class="form-card--direction form-card--wide"
            aria-label="Текущая цель"
          >
            <FormCardHeading icon="goal" tone="blue">
              <div>
                <h2>Шаг по текущей цели</h2>
                <p>
                  {{
                    hasSelectedFocus
                      ? `${hasSavedEntry ? 'Цель на эту дату' : 'Текущая цель'}: ${displayedFocusTitle}`
                      : hasRecordedGoalAction
                        ? 'Для этой записи цель не была сохранена.'
                        : hasSavedEntry
                          ? 'Для этой даты цель не была сохранена. Текущие настройки не изменяют историю.'
                          : 'Цель необязательна. Выберите её, если хотите записывать шаги к ней.'
                  }}
                </p>
              </div>
              <button
                v-if="hasSelectedFocus && isToday"
                class="card-settings-link"
                type="button"
                aria-haspopup="dialog"
                @click="openCurrentGoalDialog"
              >
                {{ store.settings.activeFocusTitle.trim() ? 'Изменить' : 'Выбрать новую' }}
              </button>
            </FormCardHeading>
            <template v-if="showGoalActionChoices">
              <FormHint>Что лучше всего описывает этот день относительно выбранной цели?</FormHint>
              <ChipGroup
                :model-value="form.actionDirection"
                :options="actionDirectionItems"
                allow-clear
                @update:model-value="setActionDirection"
              />
              <EmptyChoiceButton
                :selected="form.recordedFields.includes('actionDirection') && form.actionDirection === null"
                @click="setNoActionDirection"
              >
                Шага по цели не было
              </EmptyChoiceButton>
              <DataNote v-if="form.actionDirection === 'recovery'">
                Это значение сохранено из старой записи. Для новых дней восстановление отмечается в активности или условиях дня.
              </DataNote>
              <template v-if="form.actionDirection">
                <FormFieldLabel for="goal-action-note">Что именно произошло?</FormFieldLabel>
                <textarea
                  id="goal-action-note"
                  v-model="form.actionNote"
                  rows="2"
                  maxlength="180"
                  placeholder="Коротко опишите одно действие или полученный результат"
                ></textarea>
              </template>
              <FormDisclosure
                v-if="displayedFocusOutcomeCriterion || displayedFocusReviewDate || displayedExternalEvidenceCriterion"
                class="analysis-range goal-context-details"
              >
                <template #summary>Показать критерии цели</template>
                <p v-if="displayedFocusOutcomeCriterion" class="form-context">
                  Как понять, что получилось: {{ displayedFocusOutcomeCriterion }}
                </p>
                <p v-if="displayedFocusReviewDate" class="form-context">
                  Проверить цель:
                  {{ formatDate(displayedFocusReviewDate, { day: 'numeric', month: 'long', year: 'numeric' }) }}
                </p>
                <p v-if="displayedExternalEvidenceCriterion" class="form-context">
                  Что считать шагом: {{ displayedExternalEvidenceCriterion }}
                </p>
              </FormDisclosure>
            </template>
          </SurfaceCard>

          <div v-if="!showGoalActionChoices && !hasSavedEntry" class="optional-goal">
            <button class="card-settings-link" type="button" aria-haspopup="dialog" @click="openCurrentGoalDialog">Выбрать цель</button>
            <span>Если хотите отмечать шаги к ней</span>
          </div>

          <TodayExperimentEntry
            v-if="experimentAppliesToSelectedDate"
            v-model:completed="form.experimentCompleted"
            v-model:note="form.experimentNote"
            :experiment="store.settings.experiment"
            :error="validationError?.field === 'experiment-note' ? validationError.message : undefined"
          />
        </template>
        <template #career>
          <SurfaceCard id="career" kind="form">
            <FormCardHeading icon="goal" tone="blue">
              <div>
                <h2>Что было на работе</h2>
                <p>Отметьте занятия за день. Шаги к цели записываются отдельно.</p>
              </div>
              <RouterLink class="card-settings-link" to="/settings#work-settings">Настроить</RouterLink>
            </FormCardHeading>
            <ChipGroup
              :model-value="form.careerStates as CareerState[]"
              :options="careerItems"
              multiple
              @update:model-value="setCareerStates"
            />
            <EmptyChoiceButton
              :selected="form.recordedFields.includes('careerStates') && !form.careerStates.length"
              @click="setCareerStates([])"
            >
              Ничего из списка
            </EmptyChoiceButton>
            <DataNote>Действие по выбранной цели запишите в разделе «Шаг по текущей цели».</DataNote>
          </SurfaceCard>
        </template>
        <template #movement>
          <SurfaceCard id="movement" kind="form">
            <FormCardHeading icon="activity" tone="green">
              <div>
                <h2>Физическая активность</h2>
                <p v-if="isFirstEntry">Отметьте, была ли сегодня активность и какая.</p>
              </div>
              <RouterLink class="card-settings-link" to="/settings#movement-options">Настроить</RouterLink>
            </FormCardHeading>
            <ChipGroup
              :model-value="form.activities as ActivityId[]"
              :options="activityItems"
              multiple
              @update:model-value="setActivities"
            />
            <EmptyChoiceButton :selected="form.activitiesRecorded && !form.activities.length" @click="setActivities([])">
              Без активности
            </EmptyChoiceButton>
          </SurfaceCard>
        </template>
        <template #nutrition>
          <SurfaceCard id="nutrition" kind="form" class="form-card--nutrition">
            <FormCardHeading icon="nutrition" tone="green">
              <div>
                <h2>Питание</h2>
                <p>
                  {{ displayedNutritionCriterion || 'Отметьте, как прошёл день относительно вашего ориентира в питании.' }}
                </p>
              </div>
              <RouterLink class="card-settings-link" to="/settings#nutrition-settings">Настроить</RouterLink>
            </FormCardHeading>
            <ChipGroup :model-value="form.nutritionState" :options="nutritionOptions" allow-clear @update:model-value="setNutritionState" />
            <div class="sleep-field-grid">
              <WeightField v-model="weightKg" :error="validationError?.field === 'weight-kg' ? validationError.message : undefined" />
            </div>
            <textarea
              v-model="form.nutritionNote"
              rows="2"
              maxlength="180"
              placeholder="Например: много перекусов вечером, ел по плану, пропустил нормальный ужин"
            ></textarea>
          </SurfaceCard>
        </template>
        <template #areas>
          <SurfaceCard id="life-areas" kind="form">
            <FormCardHeading icon="event" tone="amber">
              <div>
                <h2>Области жизни</h2>
                <p v-if="isFirstEntry">Каким сферам жизни вы сегодня уделяли внимание?</p>
              </div>
              <RouterLink class="card-settings-link" to="/settings#life-areas">Настроить</RouterLink>
            </FormCardHeading>
            <ChipGroup
              :model-value="form.lifeAreas as LifeAreaId[]"
              :options="dailyLifeAreaItems"
              multiple
              @update:model-value="setLifeAreas"
            />
            <EmptyChoiceButton :selected="form.lifeAreasRecorded && !form.lifeAreas.length" @click="setLifeAreas([])">
              Ничего не отмечаю
            </EmptyChoiceButton>
          </SurfaceCard>
        </template>
      </DailyBlockLayout>
    </form>

    <AiAnalysisNudge
      v-if="!firstUseTakesPriority && activeContextCue === 'ai'"
      @dismiss="dismissAiAnalysisNudge()"
      @prepare="dismissAiAnalysisNudge()"
    />

    <PwaInstallNudge
      v-if="!firstUseTakesPriority && isToday"
      :active="activeContextCue === 'pwa'"
      :saved-entry-count="store.dailyEntries.length"
      @availability-change="pwaNudgeAvailable = $event"
    />

    <TodaySaveAction
      :dirty="isDirty"
      :disabled="saveButtonDisabled"
      :label="saveButtonText"
      :notice="draftConflict ? '' : entryChangeNotice"
      @save="save"
    />
    <CurrentGoalDialog
      :open="goalDialogOpen"
      :title="store.settings.activeFocusTitle"
      :outcome-criterion="store.settings.focusOutcomeCriterion"
      :review-date="store.settings.focusReviewDate"
      :external-evidence-criterion="store.settings.externalEvidenceCriterion"
      :saving="goalSaving"
      @close="closeCurrentGoalDialog"
      @remove="removeCurrentGoal"
      @save="saveCurrentGoal"
    />
  </TodayWorkspace>
</template>

<style scoped src="./TodayView.css"></style>

<style scoped>
@media (max-width: 360px) {
  .page-heading:not(.page-heading--historical) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 4px 8px;
  }
  .page-heading:not(.page-heading--historical) .entry-date-picker {
    display: contents;
  }
  .page-heading:not(.page-heading--historical) .yesterday-recovery {
    grid-column: 1 / -1;
    justify-self: end;
  }
}
</style>
