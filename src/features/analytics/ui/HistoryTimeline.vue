<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import SectionHeading from '@/shared/ui/layout/SectionHeading.vue';
import { RouterLink } from 'vue-router';
import ArchivePagination from '@/features/journal/ui/ArchivePagination.vue';
import CountBadge from '@/shared/ui/data-display/CountBadge.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import { formatDate } from '@/services/dates';
import { timelineTypeOptions, type TimelineTone, type TimelineItem, type TimelineFilterType } from '@/features/analytics/reviewTimeline';

type TimelineSummary = { tone: TimelineTone; label: string; count: number };

defineProps<{
  items: TimelineItem[];
  summary: TimelineSummary[];
  total: number;
  pageCount: number;
  allExperiments: boolean;
  hasPeriodItems: boolean;
  invalidRange: boolean;
}>();
const page = defineModel<number>('page', { required: true });
const filterType = defineModel<TimelineFilterType>('filterType', { required: true });
const dateFrom = defineModel<string>('dateFrom', { required: true });
const dateTo = defineModel<string>('dateTo', { required: true });

function resetFilters() {
  filterType.value = 'all';
  dateFrom.value = '';
  dateTo.value = '';
}
</script>

<template>
  <SurfaceCard kind="dashboard" class="history-timeline history-timeline--featured">
    <SectionHeading>
      <div>
        <h2>{{ allExperiments ? 'Завершённые эксперименты' : 'События и выводы' }}</h2>
      </div>
      <div class="history-timeline__header-actions">
        <CountBadge aria-live="polite">{{ total }}</CountBadge>
        <slot name="actions" />
      </div>
    </SectionHeading>
    <div v-if="!allExperiments && hasPeriodItems" class="history-timeline__filters" role="group" aria-label="Фильтры ленты">
      <label class="history-timeline__type-filter">
        <span>Тип записи</span>
        <select v-model="filterType">
          <option value="all">Все типы</option>
          <option v-for="option in timelineTypeOptions" :key="option.tone" :value="option.tone">{{ option.label }}</option>
        </select>
      </label>
      <label>
        <span>С</span>
        <DateInput v-model="dateFrom" aria-label="С какой даты" />
      </label>
      <label>
        <span>По</span>
        <DateInput v-model="dateTo" aria-label="По какую дату" :aria-invalid="invalidRange || undefined" />
      </label>
      <ActionButton variant="secondary" :disabled="filterType === 'all' && !dateFrom && !dateTo" @click="resetFilters">
        Сбросить фильтры
      </ActionButton>
    </div>
    <p v-if="invalidRange && !allExperiments" class="history-timeline__empty" role="status">Дата «По» раньше даты «С»</p>
    <p v-else-if="!total" class="history-timeline__empty" role="status">
      {{ hasPeriodItems ? 'По этим фильтрам записей нет' : 'За этот период в ленте пока нет записей' }}
    </p>
    <div v-if="summary.length" class="history-timeline__summary" aria-label="Типы найденных записей">
      <span v-for="item in summary" :key="item.tone" :class="`history-timeline__summary-item--${item.tone}`">
        <i></i>{{ item.label }} <strong>{{ item.count }}</strong>
      </span>
    </div>
    <ArchivePagination
      v-model:page="page"
      class="history-timeline__pagination"
      :page-count="pageCount"
      context-label="ленты изменений"
      preserve-control-position
    />
    <div v-if="items.length" class="history-timeline__list">
      <article
        v-for="item in items"
        :id="item.tone === 'experiment' ? `experiment-${item.key.slice('experiment:'.length)}` : undefined"
        :key="item.key"
        class="decision-timeline__item"
        :class="`history-timeline__item--${item.tone}`"
      >
        <span v-if="item.period" class="history-period">{{ item.period }}</span>
        <time v-else :datetime="item.date">{{ formatDate(item.date, { day: 'numeric', month: 'short', year: 'numeric' }) }}</time>
        <span>{{ item.type }}</span>
        <div>
          <RouterLink :to="item.to" class="history-source">{{ item.title }}</RouterLink>
          <p v-if="item.detail">{{ item.detail }}</p>
          <small v-if="item.updatedDate" class="history-updated"
            >Обновлено {{ formatDate(item.updatedDate, { day: 'numeric', month: 'short', year: 'numeric' }) }}</small
          >
        </div>
      </article>
    </div>
  </SurfaceCard>
</template>

<style scoped>
.history-timeline {
  --section-accent: var(--amber);
  --history-timeline-tone: var(--history-timeline-marker);
  position: relative;
  margin-bottom: 16px;
  border-color: var(--line-success);
}
.history-timeline::before {
  content: '';
  position: absolute;
  top: 0;
  left: 24px;
  right: 24px;
  height: 3px;
  border-radius: 0 0 4px 4px;
  background: var(--section-accent);
}
.history-timeline > .section-heading {
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding-bottom: 15px;
  border-bottom: 1px solid var(--review-section-divider);
}
.history-timeline__header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.history-timeline__filters {
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(2, minmax(0, 1fr)) auto;
  align-items: end;
  gap: 10px;
  margin-bottom: 15px;
}
.history-timeline__filters label {
  display: grid;
  min-width: 0;
  gap: 4px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 700;
}
.history-timeline__filters select,
.history-timeline__filters :deep(input) {
  min-width: 0;
  min-height: 44px;
  padding: 8px 10px;
}
.history-timeline__empty {
  margin: 0;
}
.history-timeline > .history-timeline__pagination {
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  margin: 0 0 12px;
  padding: 0 0 12px;
  border-top: 0;
  border-bottom: 1px solid var(--archive-pagination-divider);
}
.history-timeline__pagination :deep(button:first-child) {
  justify-self: start;
}
.history-timeline__pagination :deep(button:last-child) {
  justify-self: end;
}
.history-timeline__list {
  position: relative;
  display: grid;
  align-content: start;
  gap: 7px;
}
.history-timeline__summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 15px;
}
.history-timeline__summary > span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border: 1px solid var(--history-timeline-border);
  border-radius: 999px;
  background: var(--history-timeline-surface);
  color: var(--empty-guide-text);
  font-size: 11px;
  font-weight: 750;
}
.history-timeline__summary i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--history-timeline-tone);
}
.history-timeline__summary strong {
  color: var(--navy);
}
.history-timeline__summary-item--event,
.history-timeline__item--event {
  --history-timeline-tone: var(--status-danger-bright);
}
.history-timeline__summary-item--result,
.history-timeline__item--result {
  --history-timeline-tone: var(--status-success);
}
.history-timeline__summary-item--decision,
.history-timeline__item--decision {
  --history-timeline-tone: var(--brand-strong);
}
.history-timeline__summary-item--outcome,
.history-timeline__item--outcome {
  --history-timeline-tone: var(--amber);
}
.history-timeline__summary-item--observation,
.history-timeline__item--observation {
  --history-timeline-tone: var(--purple);
}
.history-source {
  color: var(--review-cue-title);
  font-weight: 700;
  text-underline-offset: 0.16em;
}
.history-source:hover {
  color: var(--brand-strong);
}
.history-updated {
  display: block;
  margin-top: 5px;
  color: var(--muted);
}
.history-timeline__summary-item--experiment,
.history-timeline__item--experiment {
  --history-timeline-tone: var(--orange);
}
.history-timeline__list > article {
  position: relative;
  display: grid;
  grid-template-columns: 105px 120px minmax(0, 1fr);
  gap: 14px;
  align-items: start;
  margin-left: 5px;
  padding: 14px 16px 14px 20px;
  border: 1px solid var(--history-timeline-item-border);
  border-left: 2px solid var(--history-timeline-line);
  border-radius: 0 14px 14px 0;
  background: var(--surface);
}
.history-timeline__list article > div {
  overflow-wrap: anywhere;
}
.history-timeline__list > article::before {
  content: '';
  position: absolute;
  left: -6px;
  top: 18px;
  width: 10px;
  height: 10px;
  border: 2px solid var(--line-inverse);
  border-radius: 50%;
  background: var(--history-timeline-tone);
  box-shadow: 0 0 0 1px var(--history-timeline-marker-ring);
}
.history-timeline__list time,
.history-period {
  color: var(--history-timeline-meta);
  font-size: 11px;
  font-weight: 750;
}
.history-timeline__list article > span:not(.history-period) {
  color: var(--history-timeline-text);
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
}
.history-timeline__list strong {
  display: block;
  color: var(--review-cue-title);
  font-size: 13px;
}
.history-timeline__list p {
  margin: 4px 0 0;
  color: var(--history-timeline-text);
  font-size: 12px;
  line-height: 1.45;
}
@media (max-width: 720px) {
  .history-timeline__filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .history-timeline__type-filter,
  .history-timeline__filters > button {
    grid-column: 1 / -1;
  }
  .history-timeline__filters > button {
    justify-self: start;
  }
  .history-timeline__list > article {
    grid-template-columns: 86px minmax(0, 1fr);
  }
  .history-timeline__list article > div {
    grid-column: 1 / -1;
  }
}
</style>
