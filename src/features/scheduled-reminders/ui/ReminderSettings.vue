<script setup lang="ts">
import { computed, onMounted, ref, toRaw, watch } from 'vue';
import { RouterLink } from 'vue-router';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { pwaPlatform } from '@/features/pwa/installation';
import { defaultReminderPreferences, reminderKinds, type ReminderKind } from '../preferences';
import { playReminderSound } from '../sound';
import { useScheduledReminders } from '../useScheduledReminders';

const reminders = useScheduledReminders();
const draft = ref(defaultReminderPreferences());
const background = ref(false);
const busy = ref(false);
const status = ref('');
const error = ref('');
const browserAllowsPush = typeof Notification !== 'undefined' && Notification.permission !== 'denied';
const principleRequired = computed(
  () => draft.value.schedules.principle.enabled && !reminders?.principles.value.some((row) => row.id === draft.value.principleId),
);
const currentPrinciples = computed(() => reminders?.principles.value ?? []);
const canEnablePush = computed(() => Boolean(reminders?.supported.value && browserAllowsPush));
const scheduleLabels: Record<ReminderKind, string> = {
  decision: 'Решение недели',
  principle: 'Выбранный принцип',
  week: 'Недельный обзор',
  month: 'Месячный обзор',
};
const days = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

onMounted(() => void reminders?.refreshPushAvailability());

watch(
  () => reminders?.preferences.value,
  (value) => {
    if (value) {
      draft.value = structuredClone(toRaw(value));
      background.value = Boolean(value.deviceId);
    }
  },
  { immediate: true },
);

async function save() {
  if (!reminders || busy.value || principleRequired.value) {
    return;
  }
  busy.value = true;
  error.value = '';
  status.value = '';
  try {
    await reminders.save(structuredClone(toRaw(draft.value)), background.value);
    status.value = 'Настройки сохранены.';
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Не удалось сохранить настройки.';
  } finally {
    busy.value = false;
  }
}

async function preview() {
  status.value = '';
  error.value = '';
  if (!(await playReminderSound())) {
    error.value = 'Браузер не смог воспроизвести сигнал.';
  }
}
</script>

<template>
  <form v-if="reminders" class="reminder-settings" @submit.prevent="save">
    <header>
      <h2>Напоминания на этом устройстве</h2>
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
          <RouterLink to="/self-reminders#principle">Добавьте принцип в «Напоминания себе»</RouterLink>
        </p>
        <p v-else-if="kind === 'principle' && draft.schedules.principle.enabled">Выбранная мысль появится утром в «Сегодня».</p>
      </div>
    </fieldset>
    <fieldset class="reminder-settings__group" :disabled="busy">
      <legend>Доставка и звук</legend>
      <div class="reminder-settings__row">
        <label class="reminder-settings__check">
          <input v-model="background" :disabled="!canEnablePush && !background" type="checkbox" />
          <span>Фоновые уведомления</span>
        </label>
        <p v-if="canEnablePush">Приходят на это устройство, даже когда «Траектория» закрыта. Тексты записей остаются внутри приложения.</p>
        <p v-else-if="pwaPlatform === 'ios'">
          <RouterLink to="/install">Добавьте «Траекторию» на экран «Домой»</RouterLink> и разрешите уведомления в системных настройках.
        </p>
        <p v-else>Проверьте разрешение на уведомления в браузере. Для фоновой доставки нужен вход в аккаунт и поддержка Web Push.</p>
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
      </div>
    </fieldset>
    <div class="reminder-settings__save">
      <ActionButton :busy="busy" busy-label="Сохраняю…" :disabled="principleRequired" type="submit">Сохранить</ActionButton>
      <p v-if="error" class="reminder-settings__error" role="alert">{{ error }}</p>
      <p v-else-if="status" role="status">{{ status }}</p>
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
  height: 48px;
  background-color: var(--surface);
}
.reminder-settings__save {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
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
