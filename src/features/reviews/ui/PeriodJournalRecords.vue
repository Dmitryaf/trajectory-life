<script setup lang="ts">
import { computed } from 'vue';
import { formatDate } from '@/services/dates';
import { lifeEventTypeOptions, resultAreaOptions, type AppSettings, type LifeEventRecord, type ResultRecord } from '@/types';
import type { ReviewPeriod } from '../periods';
import PeriodRecordCard from './PeriodRecordCard.vue';

const props = defineProps<{
  period: ReviewPeriod;
  results: ResultRecord[];
  events: LifeEventRecord[];
  customAreas: AppSettings['customLifeAreaOptions'];
}>();
const periodName = computed(() => (props.period === 'week' ? 'недели' : 'месяца'));
const resultAreaItems = computed(() => [...resultAreaOptions, ...props.customAreas]);
const resultAreaSummary = computed(() => {
  const knownAreas = resultAreaItems.value;
  const unknownAreas = [...new Set(props.results.map((result) => result.area))]
    .filter((area) => !knownAreas.some((option) => option.id === area))
    .map((area) => ({ id: area, label: area, icon: '·' }));

  return [...knownAreas, ...unknownAreas]
    .map((option) => ({ ...option, count: props.results.filter((result) => result.area === option.id).length }))
    .filter((option) => option.count > 0);
});
const eventTypeSummary = computed(() =>
  lifeEventTypeOptions
    .map((option) => ({ ...option, count: props.events.filter((event) => event.type === option.id).length }))
    .filter((option) => option.count > 0),
);

function dateLabel(date: string) {
  return formatDate(date, props.period === 'week' ? { weekday: 'short', day: 'numeric' } : { day: 'numeric', month: 'short' });
}

const resultItems = computed(() =>
  props.results.map((result) => ({
    id: result.id ?? result.createdAt,
    icon: resultAreaItems.value.find((option) => option.id === result.area)?.icon ?? '·',
    title: result.title,
    dateLabel: dateLabel(result.date),
  })),
);
const eventItems = computed(() =>
  props.events.map((event) => ({
    id: event.id ?? event.createdAt,
    icon: lifeEventTypeOptions.find((option) => option.id === event.type)?.icon ?? '·',
    title: event.title,
    dateLabel: dateLabel(event.date),
  })),
);
</script>

<template>
  <section
    v-if="results.length || events.length"
    :id="`${period}-journal`"
    class="period-records period-records--featured"
    :aria-label="period === 'week' ? 'Главные записи недели' : 'Записи месяца'"
    tabindex="-1"
  >
    <PeriodRecordCard
      v-if="results.length"
      eyebrow="Сделанные дела"
      :title="`Итоги ${periodName}`"
      :items="resultItems"
      :breakdown="resultAreaSummary"
      breakdown-label="Итоги по областям"
      :pagination-label="`итогов ${periodName}`"
    />
    <PeriodRecordCard
      v-if="events.length"
      eyebrow="Из журнала"
      :title="`События ${periodName}`"
      :items="eventItems"
      :breakdown="eventTypeSummary"
      breakdown-label="События по типам"
      :pagination-label="`событий ${periodName}`"
    />
  </section>
</template>

<style scoped>
.period-records--featured {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
  scroll-margin-top: 96px;
}
</style>
