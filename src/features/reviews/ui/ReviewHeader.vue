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
  available: boolean;
  first?: boolean;
  navigation: { previous: () => unknown; next: () => unknown; current: () => unknown };
}>();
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
  <ReviewHeading :title="weekly ? 'Итоги недели' : 'Итоги месяца'" :anchor="anchor" :period="period" />
  <div class="turn-period">
    <PeriodNavigator :title="title" :subtitle="subtitle" :hint="hint" :return-label="current ? undefined : back" v-on="navigation" />
  </div>

  <ReviewEmptyPeriod v-if="empty" :start="start" :end="end" :period="period" :available="available" />
</template>
<style scoped>
.turn-period :deep(.period-nav) {
  margin-bottom: 10px;
  padding: 0;
  background: none;
  box-shadow: none;
}
</style>
