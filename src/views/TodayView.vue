<script setup lang="ts">
import TodayFollowUps from '@/features/daily-entry/ui/TodayFollowUps.vue';
import DiaryMemory from '@/features/journal/ui/DiaryMemory.vue';
import TodaySelectedPrinciple from '@/features/scheduled-reminders/ui/TodaySelectedPrinciple.vue';
import TodayWeeklyPlan from '@/features/daily-entry/ui/TodayWeeklyPlan.vue';
import ReviewInvitations from '@/features/reviews/ui/ReviewInvitations.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { RouterLink } from 'vue-router';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import PastGoal from '@/features/daily-entry/ui/PastGoal.vue';
import { computed, ref } from 'vue';
import AiAnalysisNudge from '../features/analysis/ui/AiAnalysisNudge.vue';
import { resolveTodayContextCue } from '../features/daily-entry/contextCue';
import TodayHeading from '@/features/daily-entry/ui/TodayHeading.vue';
import WeightField from '../features/daily-entry/ui/WeightField.vue';
import { useDailyBlocksDisclosure } from '../features/daily-entry/useDailyBlocksDisclosure';
import { useTodayContext, usePreviousEntry } from '../features/daily-entry/useTodayContext';
import FirstUseRecovery from '../features/first-use/ui/FirstUseRecovery.vue';
import RecentDays from '../features/first-use/ui/RecentDays.vue';
import RecallQuestion from '../features/first-use/ui/RecallQuestion.vue';
import { firstUseScreen } from '../features/first-use/priority';
import PwaInstallNudge from '../features/pwa/ui/PwaInstallNudge.vue';
import JournalQuickCapture from '../features/journal/ui/JournalQuickCapture.vue';
import FormCardHeading from '../shared/ui/forms/FormCardHeading.vue';
import TodaySaveAction from '@/features/daily-entry/ui/TodaySaveAction.vue';
import DayAreas from '@/features/daily-entry/ui/DayAreas.vue';
import DailyBlockLayout from '@/features/daily-entry/ui/DailyBlockLayout.vue';
import { useFirstWeek } from '@/features/first-use/useFirstWeek';
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import FormFieldLabel from '../shared/ui/forms/FormFieldLabel.vue';
import FormRow from '../shared/ui/forms/FormRow.vue';
import TodayWorkspace from '@/features/self-reminders/ui/TodayWorkspace.vue';
import ChipGroup from '../shared/ui/forms/ChipGroup.vue';
import DurationInput from '../shared/ui/forms/DurationInput.vue';
import ScalePicker from '../shared/ui/forms/ScalePicker.vue';
import TodayExperimentEntry from '@/features/experiments/ui/TodayExperimentEntry.vue';
import EmptyChoiceButton from '@/features/daily-entry/ui/EmptyChoiceButton.vue';
import { useDailyEntryForm } from '../features/daily-entry/useDailyEntryForm';
import { useAppStore } from '../stores/app';
import { notifyUnknownError } from '../services/notifications';
import {
  activityOptions,
  careerOptions,
  experimentAppliesToDate,
  contextFactorOptions,
  legacyContextFactorOptions,
  legacyActivityOptions,
  legacyCareerOptions,
  nutritionOptions,
  specialDayOptions,
  type ActivityId,
  type DailyRecordedFieldId,
  type LifeAreaId,
  type NutritionState,
} from '../types';

const props = defineProps<{ initialHash?: string; firstUseMode?: string }>();
const remembering = computed(() => props.firstUseMode === 'remember');
const store = useAppStore();
const firstUsePromptHidden = ref(false);
const pwaNudgeAvailable = ref(false);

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
  saveAction,
  draftConflict,
  changeSelectedDate,
  selectDate,
  resolveDraftConflict,
  save,
} = useDailyEntryForm(store);
useDailyBlocksDisclosure(validationError);
const { returning, offer, canResume } = useFirstWeek(store, localToday);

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
const previousContext = computed(() => {
  const options = [...contextFactorOptions, ...legacyContextFactorOptions, ...store.settings.customContextFactorOptions];
  const labels = form.contextFactors.map((id) => options.find((item) => item.id === id)?.label ?? id);
  const workOptions = [...careerOptions, ...legacyCareerOptions, ...store.settings.customCareerOptions];
  const work = form.careerStates.map((id) => workOptions.find((option) => option.id === id)?.label ?? id);
  const special = specialDayOptions.find((item) => item.id === form.specialDay);
  return [
    work.length || form.recordedFields.includes('careerStates') ? 'Работа · ' + (work.join(', ') || 'Ничего из списка') : '',
    labels.join(', ') || (form.contextFactorsRecorded ? 'Ничего из списка' : ''),
    form.contextNote,
    special?.label,
    form.specialDayNote,
  ]
    .filter(Boolean)
    .join(' · ');
});
const isFirstEntry = computed(() => store.loaded && store.dailyEntries.length === 0);
const firstScreen = computed(() => firstUseScreen(store, props.firstUseMode, localToday.value));
const opensSleepNote = computed(() => props.initialHash === '#sleep-note');
const opensDayNote = computed(() => props.initialHash === '#day-note');
const { hasPrevious, editingPrevious } = usePreviousEntry(store, selectedDate, opensDayNote);
const firstUseTakesPriority = computed(
  () =>
    isToday.value &&
    !opensSleepNote.value &&
    !opensDayNote.value &&
    firstScreen.value !== 'day' &&
    (!isDirty.value || props.firstUseMode === 'start' || firstScreen.value === 'review'),
);
const displayedNutritionCriterion = computed(() =>
  hasSavedEntry.value ? form.nutritionCriterion : form.nutritionCriterion || store.settings.nutritionGoalCriterion,
);
const { recordedDays, currentWeeklyPlan, showAiAnalysisNudge, yesterday, yesterdayDraft } = useTodayContext(
  store,
  isToday,
  () => props.initialHash,
);
const experimentAppliesToSelectedDate = computed(() => {
  return experimentAppliesToDate(store.settings.experiment, selectedDate.value);
});
const activeContextCue = computed(() =>
  returning.value
    ? null
    : resolveTodayContextCue({
        firstUse: isToday.value && !opensDayNote.value && offer.value && !firstUsePromptHidden.value,
        recovery: yesterdayDraft.value,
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
</script>

<template>
  <TodayWorkspace>
    <TodayHeading
      :selected-date="selectedDate"
      :local-today="localToday"
      :welcome="firstUseTakesPriority && firstScreen === 'choice' && firstUseMode !== 'start'"
      :compact="firstUseTakesPriority || remembering"
      :show-settings="!firstUseTakesPriority"
      :show-yesterday="activeContextCue === 'recovery'"
      @select="selectDate"
      @yesterday="changeSelectedDate(yesterday)"
    >
      <ReviewInvitations v-if="firstUseTakesPriority ? firstScreen === 'review' : isToday && !returning && !remembering" />
    </TodayHeading>

    <FirstUseRecovery
      v-if="firstUseTakesPriority"
      :key="firstUseMode"
      :welcome="firstScreen === 'choice'"
      :repeat="firstUseMode === 'start'"
    />
    <RecentDays v-if="remembering" :selected="selectedDate" :today="localToday" :recorded="recordedDays" @select="changeSelectedDate" />
    <div v-if="!firstUseTakesPriority" class="day-spread">
      <JournalQuickCapture
        :key="selectedDate"
        :selected-date="selectedDate"
        :remember="remembering"
        :returning
        :previous="hasPrevious"
        :editing="editingPrevious"
        :text="form.importantFact"
        @edit="editingPrevious = $event"
        @text="form.importantFact = $event"
        @save="save"
      >
        <template #previous>
          <DayAreas :areas="form.lifeAreas" @areas="setLifeAreas" />
          <ActionButton
            v-if="remembering"
            type="submit"
            :disabled="!saveAction.dirty || saveAction.disabled"
            :busy="saveAction.saving"
            busy-label="Сохраняю…"
            >Сохранить изменения</ActionButton
          >
        </template>
        <template v-if="remembering" #ideas
          ><RecallQuestion /><RouterLink class="card-settings-link" to="/more">Открыть мою историю</RouterLink></template
        >
        <template v-if="isToday && (currentWeeklyPlan.decision || currentWeeklyPlan.plan)" #priority>
          <TodayWeeklyPlan v-bind="currentWeeklyPlan" :hash="initialHash" />
        </template>
      </JournalQuickCapture>
      <DiaryMemory v-if="isToday && !remembering" :today="localToday" />

      <section v-if="draftConflict" class="entry-change-notice draft-conflict-notice" role="alert">
        <div>
          <strong>Черновик и сохранённая запись отличаются</strong>
          <p>Выберите локальный черновик или другую сохранённую версию. До выбора запись нельзя сохранить.</p>
        </div>
        <div class="goal-dialog__actions">
          <ActionButton variant="secondary" type="button" @click="resolveDraftConflict(false)">Оставить сохранённую</ActionButton>
          <ActionButton variant="primary" type="button" @click="resolveDraftConflict(true)">Продолжить с черновиком</ActionButton>
        </div>
      </section>

      <form class="checkin-grid" :class="{ 'checkin-grid--dirty': isDirty }" @submit.prevent="save">
        <template v-if="!remembering || validationError">
          <details v-if="previousContext" class="form-card--wide previous-context" data-disclosure>
            <summary>Прежние отметки об этом дне</summary>
            <p>{{ previousContext }}</p>
          </details>
          <TodaySelectedPrinciple v-if="isToday" :open="initialHash === '#selected-principle'" />
          <TodayFollowUps v-if="isToday" :today="localToday" />
          <RouterLink v-if="isToday && canResume" class="card-settings-link form-card--wide" to="/today?first-use=resume"
            >Продолжить начатый обзор</RouterLink
          >
          <FirstUseRecovery v-if="activeContextCue === 'first-use'" @available-hidden="firstUsePromptHidden = true" />
          <DailyBlockLayout :reveal-sleep="opensSleepNote" :active="store.settings.activeDailyBlocks">
            <template #sleep>
              <SurfaceCard id="sleep" kind="form" class="form-card--sleep form-card--wide">
                <FormCardHeading icon="sleep" tone="purple">
                  <div>
                    <h2>Сон и состояние</h2>
                    <p v-if="isFirstEntry">Как спалось перед этим днём?</p>
                  </div>
                  <RouterLink class="card-settings-link" to="/settings#daily-blocks">Настроить</RouterLink>
                </FormCardHeading>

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
                  <ScalePicker
                    v-model="form.sleepQuality"
                    class="form-control"
                    label="Качество сна"
                    low-label="плохо"
                    high-label="хорошо"
                  />
                  <ScalePicker
                    v-model="form.energy"
                    class="form-control"
                    label="Энергия за день"
                    low-label="нет сил"
                    high-label="много сил"
                  />
                </FormRow>
                <div class="sleep-note-field">
                  <FormFieldLabel for="sleep-note">Заметка о сне</FormFieldLabel>
                  <AutoGrowTextarea
                    id="sleep-note"
                    v-model="form.sleepNote"
                    :rows="2"
                    placeholder="Например, проснулся в пять и долго не мог уснуть."
                  />
                </div>
                <p v-if="validationError?.field === 'sleep-hours'" class="field-error" role="alert">{{ validationError.message }}</p>
              </SurfaceCard>
            </template>
            <template #goal>
              <PastGoal :entry="form" />
              <TodayExperimentEntry
                v-if="experimentAppliesToSelectedDate"
                v-model:completed="form.experimentCompleted"
                v-model:note="form.experimentNote"
                :experiment="store.settings.experiment"
                :error="validationError?.field === 'experiment-note' ? validationError.message : undefined"
              />
            </template>
            <template #movement>
              <SurfaceCard id="movement" kind="form">
                <FormCardHeading icon="activity" tone="green">
                  <div>
                    <h2>Физическая активность</h2>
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
                <ChipGroup
                  :model-value="form.nutritionState"
                  :options="nutritionOptions"
                  allow-clear
                  @update:model-value="setNutritionState"
                />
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
          </DailyBlockLayout>
        </template>
      </form>
    </div>

    <AiAnalysisNudge
      v-if="!firstUseTakesPriority && !remembering && activeContextCue === 'ai'"
      @dismiss="dismissAiAnalysisNudge()"
      @prepare="dismissAiAnalysisNudge()"
    />

    <PwaInstallNudge
      v-if="!firstUseTakesPriority && !remembering && isToday"
      :active="activeContextCue === 'pwa'"
      :saved-entry-count="store.dailyEntries.length"
      @availability-change="pwaNudgeAvailable = $event"
    />

    <TodaySaveAction v-if="!remembering && !firstUseTakesPriority" v-bind="saveAction" @save="save" />
  </TodayWorkspace>
</template>

<style scoped src="./TodayView.css"></style>
<style scoped src="../features/daily-entry/ui/todayInteractions.css"></style>
