<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useScheduledReminders } from '../useScheduledReminders';

const props = defineProps<{ open: boolean }>();
const reminders = useScheduledReminders();
const principle = computed(() => reminders?.principle.value);
const card = useTemplateRef<HTMLElement>('principleCard');
const show = computed(() => Boolean(principle.value && (props.open || reminders?.showSelectedPrinciple.value)));
const excerpt = computed(() => {
  const text = principle.value?.text.trim() ?? '';
  return text.length > 230 ? text.slice(0, 230).replace(/\s+\S*$/, '') + '…' : text;
});
watch([card, () => props.open], ([element, targeted]) => {
  if (targeted) {
    element?.scrollIntoView?.({ block: 'nearest' });
  }
});
</script>

<template>
  <section
    v-if="show && principle"
    id="selected-principle"
    ref="principleCard"
    class="selected-principle"
    aria-labelledby="selected-principle-title"
  >
    <h2 id="selected-principle-title">{{ principle.title || 'Выбранный принцип' }}</h2>
    <p>{{ excerpt }}</p>
    <div>
      <RouterLink :to="{ path: '/self-reminders', query: { entry: principle.id } }">Перечитать полностью</RouterLink>
      <button v-if="!open" type="button" @click="reminders?.hidePrinciple()">Скрыть на сегодня</button>
    </div>
  </section>
</template>

<style scoped>
.selected-principle {
  grid-column: 1 / -1;
  min-width: 0;
  padding: 14px 16px;
  border: 1px solid var(--line-success);
  border-radius: 12px;
  background: var(--surface-success);
  overflow-wrap: anywhere;
  scroll-margin-top: 85px;
}
.selected-principle h2 {
  margin: 0;
  color: var(--navy);
  font-size: 1rem;
}
.selected-principle p {
  margin: 6px 0 0;
  white-space: pre-line;
}
.selected-principle div {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  margin-top: var(--space-action);
  gap: var(--space-control);
}
.selected-principle :is(a, button) {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  color: var(--brand-strong);
  padding: 6px 12px;
  border: 1px solid var(--line-success);
  border-radius: 12px;
  background: var(--surface);
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 650;
  cursor: pointer;
}
.selected-principle :is(a, button):hover {
  border-color: var(--chip-selected-border);
  background: var(--chip-selected-surface);
}
</style>
