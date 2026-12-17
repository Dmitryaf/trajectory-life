<script setup lang="ts">
import QuickLine from './QuickLine.vue';
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
const props = defineProps<{ selectedDate: string; remember?: boolean }>();

function createLocation(path: string, kind: string) {
  return {
    path,
    query: {
      create: '1',
      date: props.selectedDate,
      ...(props.remember ? { recall: kind } : { kind: kind === 'result' ? undefined : kind }),
    },
  };
}
</script>

<template>
  <nav class="quick-capture" :aria-label="remember ? 'Записать за выбранный день' : 'Быстрые записи'">
    <RouterLink
      v-for="item in [
        { kind: 'result', title: 'Итог', icon: 'result' },
        { kind: 'thought', title: 'Мысль', icon: 'note' },
        { kind: 'event', title: 'Событие', icon: 'event' },
      ] as const"
      :key="item.kind"
      :to="createLocation(item.kind === 'result' ? '/results' : '/events', item.kind)"
      :aria-label="remember ? item.title : 'Записать ' + item.title.toLowerCase()"
    >
      <span><UiIcon :name="item.icon" /></span><strong>{{ item.title }}</strong>
    </RouterLink>
  </nav>
  <QuickLine :day="selectedDate" />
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
