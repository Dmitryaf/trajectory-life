<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import { formatDate } from '@/services/dates';
import { useAppStore } from '@/stores/app';
import MonthRibbon from './MonthRibbon.vue';
import { monthPage, monthsWithEntries } from '../monthPages';

const props = defineProps<{ month: string }>();
const store = useAppStore();
const start = computed(() => props.month + '-01');
const title = computed(() => {
  const month = formatDate(start.value, { month: 'long' });
  return month.charAt(0).toUpperCase() + month.slice(1) + ' ' + props.month.slice(0, 4);
});
const page = computed(() => monthPage(store, start.value));
const recorded = computed(() => monthsWithEntries(store));
const sheet = ref<HTMLElement>();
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
  <PageShell class="year-book">
    <CabinHeading :date="start" :title="title">
      <RouterLink to="/more">Открыть журнал</RouterLink>
    </CabinHeading>
    <MonthRibbon :month="month" :recorded="recorded" />
    <span class="sr-only" role="status">{{ title }}</span>
    <article ref="sheet" :aria-label="title" class="month-paper">
      <section v-if="page.courses.length" class="month-course" aria-label="Ориентиры в этом месяце">
        <h2>Что было важно</h2>
        <RouterLink v-for="version in page.courses" :key="version.id" :to="version.to">
          <small>{{ version.date || version.title }}</small>
          <span>{{ version.text || version.title }}</span>
        </RouterLink>
      </section>
      <section aria-label="Записи месяца" class="month-records">
        <h2>Из дневника</h2>
        <p v-if="page.empty">За этот месяц нет записей.</p>
        <p v-else-if="!page.records.length">В этом месяце сохранились только ориентиры.</p>
        <RouterLink v-for="record in page.records" :key="record.key" :to="record.to">
          <small>{{ record.when }} · {{ record.label }}</small>
          <span>{{ record.text }}</span>
        </RouterLink>
      </section>
    </article>
  </PageShell>
</template>
<style scoped>
.year-book {
  color: var(--desk-ink);
  overflow: clip;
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
@media (min-width: 760px) {
  .month-paper:has(.month-course) {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: clamp(22px, 3vw, 40px);
  }
  .month-course {
    border-right: 1px solid var(--desk-rule);
    padding-right: clamp(22px, 3vw, 40px);
  }
}
</style>
