<script setup lang="ts">
import { computed } from 'vue';
import type { SelfReminder } from '@/model/selfReminder';
import { groupPrinciples } from '../collection';
import ReminderReadingList from './ReminderReadingList.vue';

const props = defineProps<{ reminders: readonly SelfReminder[]; compact?: boolean; editable?: boolean; selectedId?: string }>();
const groups = computed(() => groupPrinciples(props.reminders));
const pinned = computed(() => (props.compact && groups.value.length > 1 ? props.reminders.filter((item) => item.pinned) : []));
</script>

<template>
  <div class="principle-groups" :class="{ 'principle-groups--compact': compact }">
    <section v-if="pinned.length" class="principle-pins" aria-label="Закреплённые принципы">
      <h3>Закреплённые</h3>
      <ReminderReadingList :reminders="pinned" compact />
    </section>
    <details
      v-for="group in groups"
      :key="group.value ?? 'ungrouped'"
      :data-disclosure="compact ? undefined : ''"
      class="principle-group"
      :open="
        group.reminders.some((item) => item.id === selectedId) ||
        (compact ? groups.length === 1 : !group.value || group.value === 'foundation')
      "
    >
      <summary>{{ group.label }}</summary>
      <div class="principle-group__entries">
        <ReminderReadingList :reminders="group.reminders" compact :editable="editable" :selected-id="selectedId">
          <template #actions="{ reminder }"><slot name="actions" :reminder="reminder" /></template>
        </ReminderReadingList>
      </div>
    </details>
  </div>
</template>

<style scoped>
.principle-groups {
  display: grid;
  gap: 16px;
}
.principle-group {
  min-width: 0;
  border: 1px solid var(--line-success);
  border-radius: 12px;
  background: var(--surface);
}
.principle-group > summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 0.5rem;
  align-items: center;
  gap: 6px;
  min-height: 48px;
  padding: 10px 12px;
  border-radius: 11px;
  background: var(--brand-surface-strong);
  color: var(--content-inverse);
  font-size: 1.0625rem;
  font-weight: 750;
  line-height: 1.3;
  list-style: none;
  cursor: pointer;
  overflow-wrap: anywhere;
  transition:
    var(--control-transition),
    border-radius var(--motion-base) var(--motion-ease);
}
.principle-group > summary::-webkit-details-marker {
  display: none;
}
.principle-group > summary::after {
  width: 0.5rem;
  height: 0.5rem;
  justify-self: center;
  border: solid var(--mint);
  border-width: 0 2px 2px 0;
  content: '';
  transform: rotate(-45deg);
  transition: transform var(--motion-base) var(--motion-ease);
}
.principle-group > summary:hover {
  background: var(--brand-surface);
}
.principle-group > summary:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 3px;
}
.principle-group[open] > summary {
  border-end-start-radius: 0;
  border-end-end-radius: 0;
}
.principle-group[open] > summary::after {
  transform: rotate(45deg);
}
.principle-group__entries {
  padding: 4px 12px 8px;
}
.principle-group__entries :deep(summary) {
  color: var(--text);
  font-weight: 600;
}
.principle-groups--compact {
  gap: 8px;
}
.principle-groups--compact .principle-group[open] > .principle-group__entries {
  animation: content-in var(--motion-content) var(--motion-ease);
}
.principle-pins h3 {
  margin: 4px 6px 0;
  color: var(--muted);
  font-size: 0.875rem;
  font-weight: 650;
}
.principle-pins :deep(p) {
  font-size: 1rem;
  line-height: 1.55;
}
.principle-groups--compact .principle-group > summary {
  min-height: 44px;
  padding: 8px 10px;
  font-size: 0.875rem;
}
.principle-groups--compact .principle-group__entries {
  padding-inline: 8px;
}
</style>
