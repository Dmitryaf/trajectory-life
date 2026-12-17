<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAppStore } from '@/stores/app';
import { journalRecordPath } from '../journalFeed';
import QuickLine from './QuickLine.vue';
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
const props = defineProps<{ selectedDate: string; remember?: boolean; inline?: boolean }>();

const store = useAppStore();
const expanded = ref(false);
const records = computed(() =>
  [
    ...store.results.filter((r) => r.date === props.selectedDate).map((r) => ({ label: 'Итог', to: journalRecordPath('/results', r), r })),
    ...store.lifeEvents
      .filter((r) => r.date === props.selectedDate)
      .map((r) => ({ label: r.type === 'insight' ? 'Мысль' : 'Событие', to: journalRecordPath('/events', r), r })),
  ].sort((a, b) => b.r.createdAt.localeCompare(a.r.createdAt)),
);
function createLocation(path: string, kind?: string) {
  return { path, query: { create: '1', date: props.selectedDate, kind } };
}
</script>

<template>
  <section class="day-journal" :class="{ 'day-journal--paper': inline, 'day-journal--strip': !inline && records.length > 0 }">
    <div v-if="inline || records.length > 3" class="journal-heading">
      <h2>{{ records.length ? 'Из дневника' : 'Что запомнилось?' }}</h2>
      <button v-if="records.length > 3" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
        {{ expanded ? 'Свернуть' : 'Все за день (' + records.length + ')' }}
      </button>
    </div>
    <QuickLine v-if="inline && !records.length" :day="selectedDate" />
    <nav v-if="remember" class="quick-capture recall-links" aria-label="Записать за выбранный день">
      <RouterLink
        v-for="item in [
          { kind: 'result', title: 'Итог' },
          { kind: 'event', title: 'Событие' },
          { kind: 'thought', title: 'Мысль' },
        ]"
        :key="item.kind"
        :to="{ path: item.kind === 'result' ? '/results' : '/events', query: { create: '1', date: selectedDate, recall: item.kind } }"
      >
        <span><UiIcon :name="item.kind === 'result' ? 'result' : item.kind === 'event' ? 'event' : 'note'" /></span
        ><strong>{{ item.title }}</strong>
      </RouterLink>
    </nav>
    <nav v-else-if="!inline || records.length" class="quick-capture" aria-label="Быстрые записи">
      <RouterLink :to="createLocation('/results')" aria-label="Записать итог"
        ><span><UiIcon name="result" /></span><strong>Итог</strong></RouterLink
      >
      <RouterLink :to="createLocation('/events', 'thought')" aria-label="Записать мысль"
        ><span><UiIcon name="note" /></span><strong>Мысль</strong></RouterLink
      >
      <RouterLink :to="createLocation('/events', 'event')" aria-label="Записать событие"
        ><span><UiIcon name="event" /></span><strong>Событие</strong></RouterLink
      >
    </nav>
    <RouterLink v-for="item in records.slice(0, expanded ? undefined : 3)" :key="item.to" :to="item.to" class="day-record">
      <small>{{ item.label }}</small
      ><span>{{ item.r.title || item.r.note }}</span>
    </RouterLink>
  </section>
</template>

<style scoped>
.day-journal--strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  column-gap: 16px;
  padding-inline: clamp(12px, 2.4vw, 36px);
  margin-bottom: 4px;
}
.day-journal--strip .quick-capture {
  margin-bottom: 2px;
}
@media (min-width: 800px) {
  .day-journal--strip:has(.day-record:nth-last-child(2)):not(:has(.day-record:nth-last-child(3))) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .day-journal--strip:not(:has(.day-record:nth-last-child(2))) {
    grid-template-columns: minmax(0, 1fr);
  }
}
.day-journal--strip .quick-capture,
.day-journal--strip .journal-heading {
  grid-column: 1/-1;
}
.day-journal--strip .day-record {
  padding-block: 6px;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: baseline;
  gap: 8px;
  min-height: 44px;
}

.day-journal {
  min-width: 0;
}
.day-journal--paper {
  padding: clamp(12px, 2vw, 24px);
  background: var(--desk-sheet);
  margin-bottom: 16px;
  border-bottom: 1px solid var(--desk-rule);
}
.journal-heading {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.journal-heading h2 {
  margin: 0;
  color: var(--desk-ink);
  font: 400 25px/1.2 var(--desk-type);
}
.journal-heading button {
  background: transparent;
  color: var(--desk-leaf);
  border: 0;
  min-height: 44px;
  text-decoration: underline;
  cursor: pointer;
}
.day-record {
  display: grid;
  gap: 4px;
  padding-block: 12px;
  color: var(--desk-ink);
  text-decoration: none;
  border-top: 1px solid var(--desk-rule);
}
.day-record small {
  font-weight: 650;
  color: var(--desk-accent);
}
.day-record span {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow-wrap: anywhere;
  line-height: 1.55;
}
.day-record:hover span {
  text-decoration: underline;
}

.quick-capture {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0 0 16px;
}
.quick-capture.recall-links {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
@media (max-width: 360px) {
  .quick-capture a {
    flex-direction: column;
    gap: 2px;
  }
}
.quick-capture a {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 8px 10px;
  border: 1px solid var(--quick-capture-border);
  border-radius: 5px;
  position: relative;
  border-bottom: 2px solid var(--desk-rule);
  background: var(--quick-capture-surface);
  color: var(--navy);
  text-decoration: none;
  box-shadow: none;
}
.quick-capture a:first-child span {
  color: var(--desk-accent);
}
.quick-capture a:last-child span {
  color: var(--desk-leaf);
}
.quick-capture a:hover {
  background: var(--surface-success);
  box-shadow: none;
}
.quick-capture span {
  width: 20px;
  height: 20px;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  color: var(--more-view-journal-text);
}
.quick-capture strong {
  font-size: 13px;
  line-height: 1.25;
}
</style>
