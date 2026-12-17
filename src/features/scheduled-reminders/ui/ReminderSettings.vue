<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { detectStandaloneMode, pwaPlatform } from '@/features/pwa/installation';
import { defaultReminderPreferences, reminderKinds, type ReminderKind } from '../preferences';
import { playReminderSound } from '../sound';
import { pushSupport } from '../push';
import { useScheduledReminders } from '../useScheduledReminders';

const reminders = useScheduledReminders();
const settings = reminders?.settings;
const draft = settings?.draft ?? ref(defaultReminderPreferences());
const background = settings?.background ?? ref(false);
const busy = settings?.busy;
const permission = ref<typeof Notification.permission>();
const previewFailed = ref(false);
const checking = ref(false);
const needsInstallation = pwaPlatform.value === 'ios' && !detectStandaloneMode();
const signedIn = computed(() => Boolean(reminders?.owner.value && reminders.owner.value !== 'local'));
const principleRequired = computed(
  () => draft.value.schedules.principle.enabled && !reminders?.principles.value.some((row) => row.id === draft.value.principleId),
);
const currentPrinciples = computed(() => reminders?.principles.value ?? []);
const canEnablePush = computed(() => Boolean(reminders?.supported.value && permission.value !== 'denied' && !needsInstallation));
const scheduleLabels: Record<ReminderKind, string> = {
  decision: 'Решение недели',
  principle: 'Выбранный принцип',
  week: 'Недельный обзор',
  month: 'Месячный обзор',
};
const days = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

function readPermission() {
  permission.value = typeof Notification === 'undefined' ? undefined : Notification.permission;
}

onMounted(async () => {
  const requested = window.history.state?.schedulePrinciple;
  if (typeof requested === 'string' && !settings?.dirty.value && currentPrinciples.value.some((row) => row.id === requested)) {
    draft.value.principleId = requested;
    draft.value.schedules.principle.enabled = true;
    const state = { ...window.history.state };
    delete state.schedulePrinciple;
    window.history.replaceState(state, '');
  }
  readPermission();
  window.addEventListener('focus', readPermission);
  checking.value = true;
  await reminders?.refreshPushAvailability();
  checking.value = false;
});
onBeforeUnmount(() => window.removeEventListener('focus', readPermission));

async function save() {
  if (!principleRequired.value) {
    await settings?.save();
    readPermission();
  }
}

async function preview() {
  previewFailed.value = !(await playReminderSound());
}
</script>

<template>
  <form v-if="settings" class="reminder-settings" @submit.prevent="save">
    <header>
      <h2>Уведомления на этом устройстве</h2>
      <p>Выберите, о чём и когда хотите вспоминать. Сроки рассчитываются по местному времени устройства.</p>
    </header>
    <fieldset class="reminder-settings__group" :disabled="busy">
      <legend>Расписание</legend>
      <div v-for="kind in reminderKinds" :key="kind" class="reminder-settings__row">
        <label class="reminder-settings__check">
          <input v-model="draft.schedules[kind].enabled" type="checkbox" />
          <span>{{ scheduleLabels[kind] }}</span>
        </label>
        <p v-if="kind === 'week'">По воскресеньям, пока обзор доступен и не заполнен.</p>
        <p v-if="kind === 'month'">В последний день месяца, пока обзор доступен и не заполнен.</p>
        <div
          v-if="draft.schedules[kind].enabled"
          class="reminder-settings__fields"
          :class="{ 'reminder-settings__fields--principle': kind === 'principle' }"
        >
          <label v-if="kind === 'decision'">
            День недели
            <select v-model.number="draft.decisionDay">
              <option v-for="(day, index) in days" :key="day" :value="index + 1">{{ day }}</option>
            </select>
          </label>
          <label v-if="kind === 'principle'">
            Принцип
            <select v-model="draft.principleId" required>
              <option value="">Выберите принцип</option>
              <option v-for="principle in currentPrinciples" :key="principle.id" :value="principle.id">
                {{ principle.title || principle.text.slice(0, 100) }}
              </option>
            </select>
          </label>
          <label>
            Время
            <input v-model="draft.schedules[kind].time" :aria-label="'Время для «' + scheduleLabels[kind] + '»'" type="time" required />
          </label>
        </div>
        <p v-if="kind === 'principle' && draft.schedules.principle.enabled && !currentPrinciples.length">
          <RouterLink to="/self-reminders#principle">Добавьте принцип в «Принципы и мысли для себя»</RouterLink>
        </p>
        <p v-else-if="kind === 'principle' && principleRequired">Выберите действующий принцип, чтобы сохранить расписание.</p>
        <p v-else-if="kind === 'principle' && draft.schedules.principle.enabled">Выбранная мысль появится утром в «Сегодня».</p>
      </div>
    </fieldset>
    <fieldset class="reminder-settings__group" :disabled="busy">
      <legend>Доставка и звук</legend>
      <p v-if="reminders?.inAppOnly.value">В защищённом дневнике напоминания появляются только в открытом приложении.</p>
      <div v-else class="reminder-settings__row">
        <label class="reminder-settings__check">
          <input v-model="background" :disabled="!canEnablePush && !background" type="checkbox" />
          <span>Фоновые уведомления</span>
        </label>
        <p v-if="needsInstallation">
          <RouterLink to="/install">Добавьте «Траекторию» на экран «Домой»</RouterLink> и разрешите уведомления в системных настройках.
        </p>
        <p v-else-if="!signedIn">Для уведомлений при закрытом приложении войдите в аккаунт.</p>
        <p v-else-if="!pushSupport()">Браузер не поддерживает фоновые уведомления.</p>
        <p v-else-if="permission === 'denied'">Браузер блокирует уведомления. Разрешите их в настройках сайта.</p>
        <p v-else-if="checking">Проверяем доступность уведомлений…</p>
        <p v-else-if="!canEnablePush">Не удалось подключиться к сервису уведомлений. Проверьте соединение и откройте настройки заново.</p>
        <p v-else-if="permission !== 'granted'">При первом подключении разрешите уведомления в браузере.</p>
        <p v-else-if="draft.deviceId && !background">После сохранения фоновая доставка на этом устройстве отключится.</p>
        <p v-else-if="draft.deviceId">Фоновая доставка настроена на этом устройстве. Тексты записей остаются в приложении.</p>
        <p v-else-if="background">Сохраните настройки для подключения. Тексты записей останутся в приложении.</p>
        <p v-else>Браузер разрешает уведомления. Включите фоновую доставку и сохраните настройки.</p>
        <label v-if="background" class="reminder-settings__check reminder-settings__check--nested">
          <input v-model="draft.pushSound" type="checkbox" />
          <span>Системный звук фоновых уведомлений</span>
        </label>
      </div>
      <div class="reminder-settings__row">
        <label class="reminder-settings__check">
          <input v-model="draft.sound" type="checkbox" />
          <span>Звук в открытом приложении</span>
        </label>
        <p v-if="draft.sound && background && draft.pushSound">
          При включённом системном звуке фонового уведомления используется один сигнал.
        </p>
        <ActionButton type="button" variant="secondary" @click="preview">Послушать сигнал</ActionButton>
        <p v-if="previewFailed" role="alert">Браузер не смог воспроизвести сигнал.</p>
      </div>
    </fieldset>
    <div class="reminder-settings__save" :class="{ 'reminder-settings__save--active': settings.dirty.value || settings.status.value }">
      <template v-if="settings.conflict.value">
        <p role="alert">Настройки изменились в другой вкладке. Ваши правки ещё не сохранены.</p>
        <ActionButton type="button" variant="secondary" @click="settings.reset">Загрузить сохранённую версию</ActionButton>
      </template>
      <template v-else>
        <ActionButton :busy="busy" busy-label="Сохраняю…" :disabled="principleRequired || !settings.dirty.value" type="submit">
          Сохранить
        </ActionButton>
        <p v-if="settings.error.value" class="reminder-settings__error" role="alert">{{ settings.error.value }}</p>
        <p v-else-if="settings.dirty.value && !busy" role="status">Изменения не сохранены</p>
        <p v-else-if="settings.status.value" role="status">{{ settings.status.value }}</p>
      </template>
    </div>
  </form>
</template>

<style scoped>
.reminder-settings {
  display: grid;
  gap: 20px;
  min-width: 0;
  padding: clamp(14px, 3vw, 22px);
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
}
.reminder-settings h2 {
  margin: 0;
  color: var(--navy);
  font-size: 1.25rem;
}
.reminder-settings p {
  max-width: 62ch;
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 0.875rem;
}
.reminder-settings a {
  color: var(--brand-strong);
}
.reminder-settings__group {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.reminder-settings__group > legend {
  margin-bottom: 5px;
  padding: 0;
  color: var(--navy);
  font-weight: 700;
}
.reminder-settings__row {
  padding-block: 4px 10px;
  border-top: 1px solid var(--line);
}
.reminder-settings__check {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 10px;
  color: var(--navy);
  cursor: pointer;
  font-weight: 650;
}
.reminder-settings__check input {
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--accent-dark);
}
.reminder-settings__check--nested {
  margin: 4px 0 0 13px;
  font-size: 0.875rem;
  font-weight: 500;
}
.reminder-settings__fields {
  display: grid;
  max-width: 32rem;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
}
.reminder-settings__row p + .reminder-settings__fields {
  margin-top: 6px;
}
.reminder-settings__fields label {
  display: grid;
  min-width: 0;
  max-width: 100%;
  gap: 4px;
  color: var(--muted);
  font-size: 0.875rem;
}
.reminder-settings__fields :is(select, input) {
  width: 100%;
  min-width: 0;
  height: 48px;
  padding: 4px 8px;
  background-color: var(--surface);
  font-size: 1rem;
}
.reminder-settings__save {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
}
.reminder-settings__save p {
  flex: 1 1 6rem;
  margin: 0;
}
@media (min-height: 580px) {
  .reminder-settings__save--active {
    position: sticky;
    bottom: calc(12px + var(--safe-bottom));
    padding: 10px;
    margin-inline: -10px;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--surface);
    box-shadow: 0 6px 16px var(--utility-action-shadow);
  }
  .reminder-settings__save--active button {
    font-size: 0.9375rem;
    padding-inline: 14px;
  }
  .reminder-settings__group :is(button, input, select, a) {
    scroll-margin-block-end: calc(190px + var(--safe-bottom));
  }
}
@media (max-width: 979px) and (min-height: 580px) {
  .reminder-settings__save--active {
    bottom: calc(84px + var(--safe-bottom));
  }
}
p.reminder-settings__error {
  color: var(--text);
}
@media (max-width: 520px) {
  .reminder-settings__fields--principle {
    grid-template-columns: minmax(0, 1fr);
  }
  .reminder-settings__fields--principle label:last-child {
    max-width: 13rem;
  }
}
</style>
