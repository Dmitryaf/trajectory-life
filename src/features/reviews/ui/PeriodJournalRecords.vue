<script lang="ts">
let lastRecord: { owner: string; position: number; to: string } | undefined;
function takeLastRecord() {
  const record = lastRecord;
  lastRecord = undefined;
  return record;
}
</script>

<script setup lang="ts">
import { computed } from 'vue';
import { journalRecordPath } from '@/features/journal/journalFeed';
import { useAuthStore } from '@/stores/auth';
import { formatDate } from '@/services/dates';
import { lifeEventTypeOptions, resultAreaOptions, type AppSettings, type LifeEventRecord, type ResultRecord } from '@/types';
import type { ReviewPeriod } from '../periods';
import PeriodRecordCard from './PeriodRecordCard.vue';

const props = defineProps<{
  period: ReviewPeriod;
  canReturn?: boolean;
  results: ResultRecord[];
  events: LifeEventRecord[];
  customAreas: AppSettings['customLifeAreaOptions'];
}>();
const auth = useAuthStore();
const owner = auth.session?.user.id ?? 'local';
const saved = takeLastRecord();
const restore = saved?.owner === owner && saved.position === window.history.state?.position ? saved.to : '';

function backToReview() {
  const field = document.getElementById(props.period + '-impression');
  const target = field ?? document.querySelector<HTMLElement>('#' + props.period + '-review button');
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'center' });
}
function remember(to: string) {
  const position = window.history.state?.position;
  if (typeof position === 'number') {
    lastRecord = { owner, position, to };
  }
}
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
    title: result.title || result.note,
    note: result.note,
    to: journalRecordPath('/results', result),
    dateLabel: dateLabel(result.date),
  })),
);
const eventItems = computed(() =>
  props.events.map((event) => ({
    id: event.id ?? event.createdAt,
    icon: lifeEventTypeOptions.find((option) => option.id === event.type)?.icon ?? '·',
    title: event.title || event.note,
    note: event.note,
    to: journalRecordPath('/events', event),
    dateLabel: dateLabel(event.date),
  })),
);
</script>

<template>
  <section
    v-if="results.length || events.length"
    class="period-records period-records--featured"
    :aria-label="period === 'week' ? 'Главные записи недели' : 'Записи месяца'"
    tabindex="-1"
  >
    <details class="review-records" :open="!!restore || !canReturn">
      <summary>Записи {{ periodName }} · {{ results.length + events.length }}</summary>
      <div :id="`${period}-journal`" class="selected-period-records" tabindex="-1">
        <PeriodRecordCard
          v-if="results.length"
          :title="`Итоги ${periodName}`"
          :items="resultItems"
          :breakdown="resultAreaSummary"
          breakdown-label="Итоги по областям"
          :pagination-label="`итогов ${periodName}`"
          :restore="restore"
          @open="remember"
        />
        <PeriodRecordCard
          v-if="events.length"
          :title="`События ${periodName}`"
          :items="eventItems"
          :breakdown="eventTypeSummary"
          breakdown-label="События по типам"
          :pagination-label="`событий ${periodName}`"
          :restore="restore"
          @open="remember"
        />
        <button v-if="canReturn" type="button" class="back-to-review" @click="backToReview">Вернуться к обзору ↑</button>
      </div>
    </details>
  </section>
</template>

<style scoped>
.selected-period-records {
  scroll-margin-block-start: 96px;
}
.review-records {
  grid-column: 1/-1;
  width: 100%;
  min-width: 0;
}
.review-records summary {
  min-height: 44px;
  cursor: pointer;
  padding: 12px 4px;
  color: var(--brand-strong);
  font-weight: 650;
}
.back-to-review {
  justify-self: start;
  min-height: 44px;
  background: transparent;
  color: var(--desk-leaf);
  border: 0;
  font-weight: 700;
  cursor: pointer;
}
.period-records--featured {
  display: grid;
  gap: 12px;
  margin-bottom: 16px;
  scroll-margin-top: 96px;
}
</style>
