<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import ArchivePagination from '@/features/journal/ui/ArchivePagination.vue';
import CountBadge from '@/shared/ui/data-display/CountBadge.vue';

interface PeriodRecordItem {
  id: string | number;
  icon: string;
  title: string;
  note: string;
  to: string;
  dateLabel: string;
}

interface PeriodRecordBreakdownItem {
  id: string;
  icon?: string;
  label: string;
  count: number;
}

const props = withDefaults(
  defineProps<{
    restore: string;
    title: string;
    items: PeriodRecordItem[];
    breakdown: PeriodRecordBreakdownItem[];
    breakdownLabel: string;
    paginationLabel: string;
    pageSize?: number;
  }>(),
  { pageSize: 5 },
);

defineEmits<{ open: [to: string] }>();
const list = ref<HTMLUListElement>();
const index = props.items.findIndex((item) => item.to === props.restore);
const page = ref(index < 0 ? 1 : Math.floor(index / props.pageSize) + 1);
onMounted(() => {
  if (index < 0) {
    return;
  }
  const source = list.value?.children[index % props.pageSize];
  const details = source?.querySelector('details');
  if (details) {
    details.open = true;
  }
  requestAnimationFrame(() => {
    const link = source?.querySelector('a');
    link?.focus({ preventScroll: true });
    link?.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(props.items.length / props.pageSize)));
const visibleItems = computed(() => {
  const start = (page.value - 1) * props.pageSize;
  return props.items.slice(start, start + props.pageSize);
});

watch(
  () => props.items,
  () => {
    page.value = 1;
  },
);
watch(pageCount, (count) => {
  page.value = Math.min(page.value, count);
});
</script>

<template>
  <article class="period-record-card">
    <div class="period-record-card__heading">
      <h2>{{ title }}</h2>
      <CountBadge>{{ items.length }}</CountBadge>
    </div>
    <div v-if="breakdown.length" class="period-record-card__breakdown" :aria-label="breakdownLabel">
      <span v-for="item in breakdown" :key="item.id">{{ item.icon ?? '·' }} {{ item.label }} · {{ item.count }}</span>
    </div>
    <ul ref="list" class="period-record-preview">
      <li v-for="item in visibleItems" :key="item.id">
        <span aria-hidden="true">{{ item.icon }}</span>
        <details v-if="item.note && item.note !== item.title">
          <summary>
            {{ item.title }}<small>{{ item.dateLabel }}</small>
          </summary>
          <p>{{ item.note }}</p>
          <RouterLink :to="item.to" @click="$emit('open', item.to)">Открыть в журнале</RouterLink>
        </details>
        <RouterLink v-else :to="item.to" @click="$emit('open', item.to)"
          >{{ item.title }}<small>{{ item.dateLabel }}</small></RouterLink
        >
      </li>
    </ul>
    <ArchivePagination v-model:page="page" :page-count="pageCount" :context-label="paginationLabel" />
  </article>
</template>

<style scoped>
.period-record-card {
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--period-record-border);
  border-radius: 18px;
  background: var(--period-record-surface);
}
.period-record-card__heading {
  display: flex;
  min-width: 0;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}
.period-record-card__heading h2 {
  display: block;
  margin: 0;
  color: var(--navy);
}
.period-record-card__breakdown {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.period-record-card__breakdown span {
  padding: 5px 8px;
  border-radius: 999px;
  background: var(--period-record-meta-surface);
  color: var(--period-record-meta-text);
  font-size: 0.8125rem;
  font-weight: 600;
}
.period-record-preview {
  display: grid;
  margin: 14px 0;
  padding: 0;
  list-style: none;
}
.period-record-preview li {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  align-items: start;
  gap: 8px;
  border-top: 1px solid var(--period-record-note-border);
  color: var(--period-record-note-text);
  font-size: 1rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.period-record-preview li > span {
  padding-top: 10px;
  color: var(--period-record-action);
  font-weight: 850;
  text-align: center;
}
.period-record-preview summary,
.period-record-preview a {
  display: block;
  min-height: 44px;
  padding-block: 10px;
  color: var(--brand-strong);
  cursor: pointer;
  font-weight: 600;
  text-underline-offset: 3px;
}
.period-record-preview summary {
  position: relative;
  padding-right: 22px;
  list-style: none;
}
.period-record-preview summary::-webkit-details-marker {
  display: none;
}
.period-record-preview summary::after {
  position: absolute;
  top: 16px;
  right: 4px;
  width: 7px;
  height: 7px;
  border: solid currentColor;
  border-width: 0 2px 2px 0;
  content: '';
  transform: rotate(45deg);
}
.period-record-preview details[open] summary::after {
  top: 20px;
  transform: rotate(225deg);
}
.period-record-preview p {
  margin: 0;
  white-space: pre-wrap;
}
.period-record-preview summary:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}
.period-record-preview small {
  display: block;
  margin-top: 2px;
  color: var(--muted);
  font-size: 0.8125rem;
  font-weight: 400;
}
@media (max-width: 720px) {
  .period-record-card {
    padding: 16px;
  }
  .period-record-card__heading {
    align-items: flex-start;
  }
}
</style>
