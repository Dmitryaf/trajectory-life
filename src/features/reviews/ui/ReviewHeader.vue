<script setup lang="ts">
import { computed } from 'vue';
import { startOfMonth, startOfWeek, formatDate, todayKey } from '@/services/dates';
import PeriodNavigator from '@/shared/ui/navigation/PeriodNavigator.vue';
import ReviewHeading from './ReviewPageHeading.vue';
import ReviewEmptyPeriod from './ReviewEmptyPeriod.vue';
import { useReviewReminders } from '../useReviewReminders';

const props = defineProps<{
  period: 'week' | 'month';
  anchor: string;
  start: string;
  end: string;
  hint?: string;
  empty: boolean;
  saved: boolean;
  available: boolean;
  first?: boolean;
  navigation: { previous: () => unknown; next: () => unknown; current: () => unknown };
}>();
const context = useReviewReminders();
const invitation = computed(() => context?.reminders.value.find((item) => item.period === props.period && item.start === props.start));
const weekly = computed(() => props.period === 'week');
const current = computed(() => props.start === (weekly.value ? startOfWeek : startOfMonth)(todayKey()));
const title = computed(() =>
  weekly.value
    ? [props.start, props.end]
        .map((day) =>
          formatDate(day, {
            day: 'numeric',
            month: 'short',
            year: day === props.end || day.slice(0, 4) !== props.end.slice(0, 4) ? 'numeric' : undefined,
          }),
        )
        .join(' — ')
    : formatDate(props.start, { month: 'long', year: 'numeric' }),
);
const subtitle = computed(() => {
  if (props.first) {
    return 'Ваш первый обзор недели';
  }
  if (!current.value) {
    return '';
  }
  return weekly.value ? 'Текущая неделя' : 'Текущий месяц';
});
const back = computed(() => (weekly.value ? 'К текущей неделе' : 'К текущему месяцу'));
</script>
<template>
  <ReviewHeading
    :title="weekly ? 'Неделя' : 'Месяц'"
    :anchor="anchor"
    :saved="saved"
    :href="available ? '#' + period + '-review' : undefined"
    :period="period"
  />
  <PeriodNavigator :title="title" :subtitle="subtitle" :hint="hint" :return-label="current ? undefined : back" v-on="navigation" />
  <button v-if="invitation" type="button" class="dismiss-invitation" @click="context?.dismiss(invitation)">
    Скрыть ссылку на «Сегодня» до {{ weekly ? 'следующей недели' : 'следующего месяца' }}
  </button>
  <ReviewEmptyPeriod v-if="empty" :start="start" :end="end" :period="period" :available="available" />
</template>
<style scoped>
.dismiss-invitation {
  justify-self: start;
  min-height: 44px;
  padding: 6px 8px;
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  color: var(--desk-leaf);
}
.dismiss-invitation:is(:hover, :focus-visible) {
  text-decoration: underline;
}
</style>
