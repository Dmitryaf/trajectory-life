<script setup lang="ts">
import { computed } from 'vue';
import { startOfMonth, startOfWeek, formatDate, todayKey } from '@/services/dates';
import PeriodNavigator from '@/shared/ui/navigation/PeriodNavigator.vue';
import ReviewHeading from './ReviewPageHeading.vue';
import ReviewEmptyPeriod from './ReviewEmptyPeriod.vue';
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
const weekly = computed(() => props.period === 'week');
const current = computed(() => props.start === (weekly.value ? startOfWeek : startOfMonth)(todayKey()));
const title = computed(() =>
  weekly.value
    ? [props.start, props.end].map((day) => formatDate(day, { day: 'numeric', month: 'short' })).join(' — ')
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
  <ReviewEmptyPeriod v-if="empty" :start="start" :end="end" :period="period" :available="available" />
</template>
