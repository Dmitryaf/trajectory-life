<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import ExternalAnalysisRange from '@/features/analysis/ui/ExternalAnalysisRange.vue';
import JournalHome from './JournalHome.vue';
import JournalRow from './JournalRow.vue';
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import { formatDate, todayKey, endOfWeek } from '@/services/dates';
import { useAppStore } from '@/stores/app';
import { useMonthReading } from '../useMonthReading';
import MonthRibbon from './MonthRibbon.vue';
import { monthPage, monthsWithEntries } from '../monthPages';

const emit = defineEmits<{ read: [] }>();
const props = defineProps<{ month: string }>();
const store = useAppStore();
const start = computed(() => props.month + '-01');
const year = computed(() => props.month.slice(0, 4));
const yearRange = computed(() => ({
  from: year.value + '-01-01',
  to: year.value === todayKey().slice(0, 4) ? todayKey() : year.value + '-12-31',
}));
const title = computed(() => {
  const month = formatDate(start.value, { month: 'long' });
  return month.charAt(0).toUpperCase() + month.slice(1) + ' ' + props.month.slice(0, 4);
});
const page = computed(() => monthPage(store, start.value, todayKey()));
const recorded = computed(() => monthsWithEntries(store));
const sheet = ref<HTMLElement>();
const { sections, current, shown, select, first, offset, remember, size } = useMonthReading(start, page, sheet);
const selectedWeek = computed(() => (current.value && current.value.key !== 'overview' ? current.value.key : ''));
const journalPeriod = computed(() => {
  const week = selectedWeek.value;
  const from = week > start.value ? week : start.value;
  const to = week ? endOfWeek(week) : page.value.end;
  return { from, to: to < page.value.end ? to : page.value.end };
});
const visibleCourses = computed(() => {
  const { from, to } = journalPeriod.value;
  return page.value.courses.filter((course) => course.from <= to && course.through >= from);
});
function rememberRecord(key: string, event: MouseEvent) {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  remember(key);
  emit('read');
}
let turn: Animation | undefined;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
function stop() {
  turn?.cancel();
  turn = undefined;
}
watch(
  start,
  (value, previous) => {
    stop();
    if (document.hidden || reduce.matches || !sheet.value?.animate) {
      return;
    }
    const direction = value > previous ? 1 : -1;
    turn = sheet.value.animate(
      [
        { opacity: 0.65, transform: `perspective(1100px) translateX(${direction * 12}px) rotateY(${direction * 3}deg)` },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 320, easing: 'cubic-bezier(.16,.76,.22,1)' },
    );
  },
  { flush: 'post' },
);
onMounted(() => {
  reduce.addEventListener('change', stop);
  document.addEventListener('visibilitychange', stop);
});
onBeforeUnmount(() => {
  stop();
  reduce.removeEventListener('change', stop);
  document.removeEventListener('visibilitychange', stop);
});
</script>
<template>
  <JournalHome class="year-book" :month :week="selectedWeek">
    <template #heading>
      <CabinHeading :date="start" :title="title">
        <RouterLink :to="{ path: '/more', query: journalPeriod }" @click="rememberRecord('journal', $event)">Записи месяца</RouterLink>
      </CabinHeading>
    </template>
    <template #calendar>
      <MonthRibbon :month="month" :recorded="recorded" />
      <nav class="year-links" aria-label="Чтение за год">
        <span>За {{ year }} год</span>
        <RouterLink
          data-key="year-favorites"
          :to="{ path: '/more', query: { ...yearRange, favorites: '1' } }"
          @click="rememberRecord('year-favorites', $event)"
          >Избранное</RouterLink
        >
        <RouterLink
          data-key="year-reviews"
          :to="{ path: '/more', query: { ...yearRange, kind: 'reviews' } }"
          @click="rememberRecord('year-reviews', $event)"
          >Обзоры</RouterLink
        >
        <RouterLink
          data-key="year-course"
          :to="{ path: '/more', query: { ...yearRange, kind: 'course' } }"
          aria-label="Изменения ориентиров"
          @click="rememberRecord('year-course', $event)"
          >Ориентиры</RouterLink
        >
      </nav>
    </template>
    <ExternalAnalysisRange :key="month" :range-months="1" :dates="{ from: start, to: page.end }" />
    <span class="sr-only" role="status">{{ title }}</span>
    <article ref="sheet" :aria-label="title" class="month-paper">
      <nav v-if="current" class="reading-index" aria-label="Страницы месяца">
        <select aria-label="Неделя или обзор" :value="current.key" @change="select(($event.target as HTMLSelectElement).value)">
          <option v-for="group in sections" :key="group.key" :value="group.key">{{ group.label }}</option>
        </select>
        <button
          v-for="group in sections"
          :key="group.key"
          type="button"
          :aria-pressed="group.key === current.key"
          @click="select(group.key)"
        >
          <strong>{{ group.label }}</strong
          ><span>{{ group.preview }}</span>
        </button>
      </nav>
      <div class="reading-page">
        <section v-if="visibleCourses.length" class="month-course" aria-label="Ориентиры в этом месяце">
          <h2>Что было важно</h2>
          <JournalRow
            v-for="version in visibleCourses"
            :key="version.id"
            :entry-key="'course:' + version.id"
            :label="version.date + ' · ' + version.title"
          >
            <RouterLink :to="version.to" :data-key="'course:' + version.id" @click="rememberRecord('course:' + version.id, $event)">
              <small>{{ version.date }}</small>
              <span>{{ selectedWeek ? version.focus || version.title : version.text || version.title }}</span>
            </RouterLink>
          </JournalRow>
        </section>
        <section aria-label="Записи месяца" class="month-records">
          <h2 v-if="!current || shown.length">{{ current?.label ?? 'Из дневника' }}</h2>
          <p v-if="page.empty">За этот месяц нет записей.</p>
          <p v-else-if="!page.records.length">В этом месяце сохранились только ориентиры.</p>
          <JournalRow
            v-for="record in shown"
            :key="record.key"
            :entry-key="record.key"
            :label="record.when + ' · ' + record.label + ' · ' + record.text.slice(0, 40)"
          >
            <RouterLink :data-key="record.key" :to="record.to" @click="rememberRecord(record.key, $event)">
              <small>{{ record.when }} · {{ record.label }}</small>
              <span>{{ record.text }}</span>
            </RouterLink>
          </JournalRow>
        </section>
        <div v-if="current && current.rows.length > size" class="reading-pages">
          <button type="button" :disabled="!first" @click="offset = first - size">← Назад</button>
          <small role="status">{{ first + 1 }}–{{ first + shown.length }} из {{ current.rows.length }}</small>
          <button type="button" :disabled="first + size >= current.rows.length" @click="offset = first + size">Дальше →</button>
        </div>
      </div>
    </article>
  </JournalHome>
</template>
<style scoped>
.year-book {
  color: var(--desk-ink);
  overflow: clip;
}
.year-links {
  display: flex;
  align-items: center;
  gap: 0 clamp(8px, 2.8vw, 18px);
  flex-wrap: wrap;
  font-size: clamp(0.8125rem, 3.6vw, 0.875rem);
  margin-block: 4px;
}
.year-links a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
}
.year-links a:is(:hover, :focus-visible) {
  text-decoration-thickness: 2px;
}
.year-book :deep(.cabin-heading h1) {
  font-size: clamp(24px, 3.8vw, 36px);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (min-width: 721px) and (max-width: 990px) {
  .year-book :deep(.cabin-heading h1) {
    font-size: 24px;
  }
}
a {
  color: var(--desk-leaf);
  text-underline-offset: 4px;
}
.month-paper {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  background: var(--desk-sheet);
  border-bottom: 1px solid var(--desk-rule);
  padding: clamp(16px, 3vw, 34px);
}
.month-paper section {
  min-width: 0;
}
h2 {
  font: 400 clamp(23px, 3vw, 29px)/1.2 var(--desk-type);
  margin: 0 0 10px;
}
.month-paper a {
  display: grid;
  gap: 5px;
  padding: 16px 0;
  border-top: 1px solid var(--desk-rule);
  text-decoration: none;
}
.month-paper a:hover span {
  text-decoration: underline;
}
.month-paper span {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  overflow: hidden;
  overflow-wrap: anywhere;
  color: var(--desk-ink);
  line-height: 1.55;
  white-space: pre-line;
}
.month-course {
  margin-bottom: 24px;
}
.month-course span {
  font: 400 19px/1.45 var(--desk-type);
}
small {
  color: var(--desk-accent);
  font-size: 13px;
  font-weight: 600;
}
.reading-index,
.reading-page {
  min-width: 0;
}
.reading-index button,
.reading-pages button {
  min-height: 44px;
  background: transparent;
  color: var(--desk-leaf);
  border: 0;
  cursor: pointer;
  padding: 9px;
}
.reading-pages {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
.reading-pages button:disabled {
  opacity: 0.55;
  cursor: default;
}
.reading-index button {
  display: none;
  text-align: left;
}
.reading-index select {
  width: 100%;
  margin-bottom: 16px;
}
.reading-index button[aria-pressed='true'],
.reading-index button:hover,
.reading-pages button:enabled:hover {
  background: var(--desk-wash);
}
.reading-index button[aria-pressed='true'] {
  box-shadow: inset 3px 0 var(--desk-accent);
}
.reading-index button span {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  color: var(--muted);
}
@media (max-width: 759px) {
  .month-paper:has(.reading-index) .month-records h2 {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
@media (min-width: 760px) {
  .month-paper:has(.reading-index),
  .reading-page:has(.month-course):only-child {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: clamp(22px, 3vw, 40px);
  }
  .reading-index select {
    display: none;
  }
  .reading-index button {
    display: block;
    width: 100%;
    border-bottom: 1px solid var(--desk-rule);
  }
  .reading-index,
  .reading-page:only-child .month-course {
    border-right: 1px solid var(--desk-rule);
    padding-right: clamp(14px, 2vw, 32px);
  }
}
</style>
