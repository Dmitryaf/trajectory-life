<script setup lang="ts">
import DataNote from '@/shared/ui/content/DataNote.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import AccountSettingsCard from '@/features/auth/ui/AccountSettingsCard.vue';
import { pwaPlatform } from '@/features/pwa/installation';
import ReminderSettings from '@/features/scheduled-reminders/ui/ReminderSettings.vue';
import CloudSyncSettingsCard from '@/features/sync/ui/CloudSyncSettingsCard.vue';
import ChipGroup from '@/shared/ui/forms/ChipGroup.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import IconButton from '@/shared/ui/actions/IconActionButton.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import { useAuthStore } from '@/stores/auth';
import type { DailyBlockId } from '@/types';
import { settingsGroupForHash, settingsGroups, type SettingsGroup } from '../navigation';
import { useSettingsForm } from '../useSettingsForm';
import DailyLayoutSettings from './DailyLayoutSettings.vue';
import SettingsBlockRow from './SettingsBlockRow.vue';
import SettingsCard from './SettingsCard.vue';
import SettingsOptionAction from './SettingsOptionAction.vue';

const props = withDefaults(defineProps<{ initialHash?: string }>(), { initialHash: '' });
const auth = useAuthStore();
const activeSettingsGroup = ref<SettingsGroup>('daily');
const openSections = ref<string[]>([]);
const passwordRecoveryRequested = new URLSearchParams(window.location.search).get('password-recovery') === '1';
const optionPanelIds: Partial<Record<DailyBlockId, string>> = {
  context: 'context-options',
  career: 'work-settings',
  movement: 'movement-options',
  nutrition: 'nutrition-settings',
};
const optionSections = new Set([...Object.values(optionPanelIds), 'life-areas']);

function toggleSection(id: string) {
  openSections.value = openSections.value.includes(id)
    ? openSections.value.filter((section) => section !== id)
    : [...openSections.value, id];
}

function scrollToSection(id: string) {
  void nextTick(() => document.getElementById(id)?.scrollIntoView?.({ block: 'start' }));
}

function syncSettingsGroupWithLocation(hash = props.initialHash || window.location.hash) {
  activeSettingsGroup.value = passwordRecoveryRequested ? 'account' : (settingsGroupForHash(hash) ?? 'daily');
  const id = hash.replace(/^#/, '');
  if (optionSections.has(id) && !openSections.value.includes(id)) {
    openSections.value = [...openSections.value, id];
  }
  if (id) {
    scrollToSection(id);
  }
}

function handleHashChange() {
  syncSettingsGroupWithLocation(window.location.hash);
}

function selectSettingsGroup(group: (typeof settingsGroups)[number]) {
  activeSettingsGroup.value = group.id;
  window.history.replaceState(window.history.state, '', `#${group.hash}`);
}

watch(() => props.initialHash, syncSettingsGroupWithLocation);
onMounted(() => {
  syncSettingsGroupWithLocation();
  window.addEventListener('hashchange', handleHashChange);
});
onBeforeUnmount(() => window.removeEventListener('hashchange', handleHashChange));

const {
  dailyBlockOptions,
  settings,
  cardDirty,
  importInput,
  newCareerLabel,
  newActivityLabel,
  newLifeAreaLabel,
  newContextFactorLabel,
  allCareerOptions,
  activeActivityOptions,
  hiddenActivityOptions,
  allLifeAreaOptions,
  activeContextFactorOptions,
  hiddenContextFactorOptions,
  storageProtectionTitle,
  storageProtectionText,
  isSaving,
  save,
  toggleDailyBlock,
  selectLifeAreas,
  addCareerOption,
  addActivityOption,
  removeActivityOption,
  restoreActivityOption,
  removeCareerOption,
  addLifeArea,
  removeLifeArea,
  addContextFactor,
  removeContextFactor,
  restoreContextFactor,
  exportData,
  importData,
  clearAll,
  replaceSettingsFromStore,
} = useSettingsForm();

function toggleDailyNote() {
  const showDailyNote = !settings.showDailyNote;
  return save(showDailyNote ? 'Заметка дня показана' : 'Заметка дня скрыта', 'daily-note', { ...settings, showDailyNote });
}
</script>

<template>
  <PageShell inner class="page--settings">
    <h1 class="settings-title">Настройки</h1>
    <div class="settings-layout">
      <nav class="settings-nav" aria-label="Разделы настроек">
        <button
          v-for="group in settingsGroups"
          :key="group.id"
          type="button"
          :aria-current="activeSettingsGroup === group.id ? 'page' : undefined"
          @click="selectSettingsGroup(group)"
        >
          {{ group.label }}
        </button>
      </nav>
      <div class="settings-content">
        <section v-show="activeSettingsGroup === 'daily'" id="daily-settings" aria-label="Настройка ежедневной записи">
          <div id="daily-blocks" class="settings-panel">
            <div class="settings-panel__heading">
              <h2>Ежедневная запись</h2>
              <p>Выберите, что показывать в «Сегодня». Отметки из скрытых блоков остаются в истории.</p>
            </div>
            <div class="settings-block">
              <SettingsBlockRow
                label="Заметка дня"
                :active="settings.showDailyNote"
                :saving="isSaving('daily-note')"
                @toggle="toggleDailyNote"
              />
            </div>
            <div v-for="block in dailyBlockOptions" :id="optionPanelIds[block.id]" :key="block.id" class="settings-block">
              <SettingsBlockRow
                :label="block.label"
                :active="settings.activeDailyBlocks.includes(block.id)"
                :saving="isSaving('daily-blocks')"
                :options-id="optionPanelIds[block.id] && `${optionPanelIds[block.id]}-panel`"
                :expanded="openSections.includes(optionPanelIds[block.id] ?? '')"
                @toggle="toggleDailyBlock(block.id)"
                @disclose="toggleSection(optionPanelIds[block.id] ?? '')"
              />
              <div
                v-if="block.id === 'movement'"
                v-show="openSections.includes('movement-options')"
                id="movement-options-panel"
                class="settings-block__options settings-card--movement"
              >
                <div class="custom-list context-factor-list">
                  <div v-for="option in activeActivityOptions" :key="option.id" class="custom-list__item">
                    <span
                      ><i v-if="option.icon">{{ option.icon }}</i
                      >{{ option.label }}</span
                    >
                    <SettingsOptionAction
                      mode="hide"
                      :label="option.label"
                      :disabled="isSaving('activity')"
                      @click="removeActivityOption(option.id)"
                    />
                  </div>
                </div>
                <div class="custom-options">
                  <FormFieldLabel for="new-activity-option">Добавить свой вариант</FormFieldLabel>
                  <div class="inline-add">
                    <input
                      id="new-activity-option"
                      v-model="newActivityLabel"
                      type="text"
                      maxlength="40"
                      placeholder="Например: плавание"
                      @keyup.enter="addActivityOption"
                    />
                    <ActionButton
                      variant="secondary"
                      type="button"
                      :disabled="!newActivityLabel.trim() || isSaving('activity')"
                      @click="addActivityOption"
                    >
                      Добавить
                    </ActionButton>
                  </div>
                  <div v-if="hiddenActivityOptions.length" class="hidden-options">
                    <FormFieldLabel tag="span">Убраны из ежедневной записи</FormFieldLabel>
                    <div class="hidden-options__list">
                      <SettingsOptionAction
                        v-for="option in hiddenActivityOptions"
                        :key="option.id"
                        mode="restore"
                        :label="option.label"
                        :disabled="isSaving('activity')"
                        @click="restoreActivityOption(option.id)"
                      />
                    </div>
                  </div>
                  <DataNote>Убранные варианты не предлагаются в новых записях. Прежние отметки сохраняются в истории и выгрузке.</DataNote>
                </div>
              </div>
              <div
                v-if="block.id === 'context'"
                v-show="openSections.includes('context-options')"
                id="context-options-panel"
                class="settings-block__options settings-card--context"
              >
                <div class="custom-list context-factor-list">
                  <div v-for="option in activeContextFactorOptions" :key="option.id" class="custom-list__item">
                    <span
                      ><i v-if="option.icon">{{ option.icon }}</i
                      >{{ option.label }}</span
                    >
                    <SettingsOptionAction
                      mode="hide"
                      :label="option.label"
                      :disabled="isSaving('context')"
                      @click="removeContextFactor(option.id)"
                    />
                  </div>
                </div>
                <div class="custom-options">
                  <FormFieldLabel for="new-context-factor">Добавить своё условие</FormFieldLabel>
                  <div class="inline-add">
                    <input
                      id="new-context-factor"
                      v-model="newContextFactorLabel"
                      type="text"
                      maxlength="40"
                      placeholder="Например: долгая дорога"
                      @keyup.enter="addContextFactor"
                    />
                    <ActionButton
                      variant="secondary"
                      type="button"
                      :disabled="!newContextFactorLabel.trim() || isSaving('context')"
                      @click="addContextFactor"
                    >
                      Добавить
                    </ActionButton>
                  </div>
                  <div v-if="hiddenContextFactorOptions.length" class="hidden-options">
                    <FormFieldLabel tag="span">Убраны из ежедневной записи</FormFieldLabel>
                    <div class="hidden-options__list">
                      <SettingsOptionAction
                        v-for="option in hiddenContextFactorOptions"
                        :key="option.id"
                        mode="restore"
                        :label="option.label"
                        :disabled="isSaving('context')"
                        @click="restoreContextFactor(option.id)"
                      />
                    </div>
                  </div>
                  <DataNote>Минус убирает вариант из ежедневной записи. Прежние отметки остаются в истории, графиках и выгрузке.</DataNote>
                </div>
              </div>
              <div
                v-if="block.id === 'career'"
                v-show="openSections.includes('work-settings')"
                id="work-settings-panel"
                class="settings-block__options settings-card--career"
              >
                <FormFieldLabel tag="span">Варианты в ежедневной записи</FormFieldLabel>
                <div class="option-preview">
                  <span v-for="option in allCareerOptions" :key="option.id" class="option-pill">
                    <i v-if="option.icon">{{ option.icon }}</i
                    >{{ option.label }}
                  </span>
                </div>
                <div class="custom-options">
                  <FormFieldLabel for="new-career-option">Добавить свой вариант</FormFieldLabel>
                  <div class="inline-add">
                    <input
                      id="new-career-option"
                      v-model="newCareerLabel"
                      type="text"
                      maxlength="32"
                      placeholder="Например: урок, смена, заказ или собеседование"
                      @keyup.enter="addCareerOption"
                    />
                    <ActionButton
                      variant="secondary"
                      type="button"
                      :disabled="!newCareerLabel.trim() || isSaving('career')"
                      @click="addCareerOption"
                    >
                      Добавить
                    </ActionButton>
                  </div>
                  <div v-if="settings.customCareerOptions.some((option) => !option.archived)" class="custom-list">
                    <div
                      v-for="option in settings.customCareerOptions.filter((item) => !item.archived)"
                      :key="option.id"
                      class="custom-list__item"
                    >
                      <span
                        ><i>{{ option.icon }}</i
                        >{{ option.label }}</span
                      >
                      <IconButton
                        icon="delete"
                        danger
                        :label="`Скрыть ${option.label}`"
                        :disabled="isSaving('career')"
                        @click="removeCareerOption(option.id)"
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div
                v-if="block.id === 'nutrition'"
                v-show="openSections.includes('nutrition-settings')"
                id="nutrition-settings-panel"
                class="settings-block__options settings-card--nutrition"
              >
                <FormFieldLabel for="nutrition-criterion">Что означает «поддержало цель»</FormFieldLabel>
                <textarea
                  id="nutrition-criterion"
                  v-model="settings.nutritionGoalCriterion"
                  rows="3"
                  maxlength="280"
                  placeholder="Например: ел по плану, был нормальный ужин, не было незапланированных вечерних перекусов"
                ></textarea>
                <ActionButton
                  variant="primary"
                  type="button"
                  :busy="isSaving('nutrition')"
                  busy-label="Сохраняю…"
                  @click="save('Критерий питания сохранён', 'nutrition')"
                  >Сохранить настройки</ActionButton
                >
                <p v-if="cardDirty('nutrition')" class="settings-card-status" role="status">Есть несохранённые изменения</p>
              </div>
            </div>
            <DailyLayoutSettings v-if="activeSettingsGroup === 'daily'" :active="settings.activeDailyBlocks" />
          </div>

          <div id="life-areas" class="settings-panel settings-card--areas">
            <div class="settings-panel__heading settings-panel__heading--row">
              <div>
                <h2>Области жизни</h2>
                <p>В ежедневной записи и обзорах: {{ settings.activeLifeAreas.length }}</p>
              </div>
              <button
                type="button"
                class="settings-disclosure"
                :aria-expanded="openSections.includes('life-areas')"
                aria-controls="life-area-options"
                @click="toggleSection('life-areas')"
              >
                {{ openSections.includes('life-areas') ? 'Свернуть' : 'Настроить области' }}
              </button>
            </div>
            <fieldset v-show="openSections.includes('life-areas')" id="life-area-options" :disabled="isSaving('life-areas')">
              <ChipGroup
                :model-value="settings.activeLifeAreas"
                :options="allLifeAreaOptions"
                multiple
                @update:model-value="selectLifeAreas"
              />
              <div class="custom-options">
                <FormFieldLabel for="new-life-area">Своя область</FormFieldLabel>
                <div class="inline-add">
                  <input
                    id="new-life-area"
                    v-model="newLifeAreaLabel"
                    type="text"
                    maxlength="32"
                    placeholder="Учёба"
                    @keyup.enter="addLifeArea"
                  />
                  <ActionButton
                    variant="secondary"
                    type="button"
                    :disabled="!newLifeAreaLabel.trim() || isSaving('life-areas')"
                    @click="addLifeArea"
                  >
                    Добавить
                  </ActionButton>
                </div>
                <div v-if="settings.customLifeAreaOptions.some((option) => !option.archived)" class="custom-list">
                  <div
                    v-for="option in settings.customLifeAreaOptions.filter((item) => !item.archived)"
                    :key="option.id"
                    class="custom-list__item"
                  >
                    <span
                      ><i>{{ option.icon }}</i
                      >{{ option.label }}</span
                    >
                    <IconButton
                      icon="delete"
                      danger
                      :label="`Скрыть ${option.label}`"
                      :disabled="isSaving('life-areas')"
                      @click="removeLifeArea(option.id)"
                    />
                  </div>
                </div>
              </div>
            </fieldset>
          </div>
        </section>
        <section v-if="activeSettingsGroup === 'reminders'" id="reminder-settings" aria-label="Уведомления и расписание">
          <ReminderSettings />
        </section>
        <section v-show="activeSettingsGroup === 'data'" id="data-settings" class="settings-group" aria-label="Данные и синхронизация">
          <CloudSyncSettingsCard @resolved="replaceSettingsFromStore" />

          <SettingsCard id="backup-settings" class="settings-card--backup">
            <header class="settings-card__heading">
              <h2>Резервная копия</h2>
              <p>Скачайте файл для восстановления или переноса записей.</p>
            </header>
            <div class="cloud-sync-note" role="status">
              <strong>{{ storageProtectionTitle }}</strong>
              <p>{{ storageProtectionText }}</p>
            </div>
            <div class="data-actions">
              <ActionButton variant="secondary" type="button" @click="exportData">Скачать копию</ActionButton>
              <ActionButton
                variant="secondary"
                type="button"
                :busy="isSaving('import')"
                busy-label="Восстанавливаю…"
                @click="importInput?.click()"
                >Восстановить из копии</ActionButton
              >
              <input ref="importInput" hidden type="file" accept="application/json" :disabled="isSaving('import')" @change="importData" />
            </div>
            <div class="danger-zone">
              <div>
                <strong>Удалить все данные</strong>
                <p>Записи, итоги, обзоры и настройки будут очищены.</p>
              </div>
              <ActionButton variant="danger" type="button" :busy="isSaving('clear-data')" busy-label="Удаляю…" @click="clearAll"
                >Удалить</ActionButton
              >
            </div>
          </SettingsCard>
        </section>

        <section
          v-show="activeSettingsGroup === 'account'"
          id="account-settings"
          class="settings-group"
          aria-label="Аккаунт и безопасность"
        >
          <AccountSettingsCard :password-recovery-requested="passwordRecoveryRequested" @local-data-reset="replaceSettingsFromStore" />
        </section>
      </div>
    </div>
    <nav class="diary-help" aria-label="Знакомство с приложением">
      <RouterLink class="settings-install-link" to="/today?guide=start">Познакомиться с дневником</RouterLink>
      <RouterLink class="settings-install-link" to="/#top">Открыть главную страницу</RouterLink>
    </nav>
    <RouterLink v-if="!auth.requiresAuth && pwaPlatform !== 'other'" class="settings-install-link" to="/install">
      Установить приложение
    </RouterLink>
  </PageShell>
</template>

<style scoped src="./SettingsScreen.css"></style>
