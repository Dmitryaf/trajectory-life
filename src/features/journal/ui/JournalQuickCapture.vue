<script setup lang="ts">
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
const props = defineProps<{ selectedDate: string; remember?: boolean }>();

function createLocation(path: string, kind?: string) {
  return { path, query: { create: '1', date: props.selectedDate, kind } };
}
</script>

<template>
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
  <nav v-else class="quick-capture" aria-label="Быстрые записи">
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
</template>

<style scoped>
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
