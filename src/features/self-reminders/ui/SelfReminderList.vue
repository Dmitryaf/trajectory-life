<script setup lang="ts">
import { computed } from 'vue';
import ReminderReadingList from './ReminderReadingList.vue';
import { selfReminderCategories, type SelfReminder } from '@/model/selfReminder';
import { compareReminders, groupPrinciples } from '../collection';

const props = withDefaults(
  defineProps<{ reminders: readonly SelfReminder[]; heading?: 'h2' | 'h3'; editable?: boolean; selectedId?: string }>(),
  { heading: 'h2', selectedId: undefined },
);
const categories = computed(() => {
  return selfReminderCategories
    .map((category) => ({
      ...category,
      reminders: props.reminders.filter((reminder) => reminder.category === category.value).sort(compareReminders),
    }))
    .filter((category) => category.reminders.length);
});
const principles = computed(() => groupPrinciples(categories.value.find((category) => category.value === 'principle')?.reminders ?? []));
</script>

<template>
  <div class="self-reminder-list">
    <section v-for="category in categories" :id="category.value" :key="category.value">
      <component :is="heading">{{ category.label }}</component>
      <template v-if="category.value === 'principle'">
        <details
          v-for="group in principles"
          :key="group.value ?? 'ungrouped'"
          class="self-reminder-list__group"
          :open="group.reminders.some((item) => item.id === selectedId) || !group.value || group.value === 'foundation'"
        >
          <summary>{{ group.label }}</summary>
          <ReminderReadingList :reminders="group.reminders" compact :editable="editable" :selected-id="selectedId">
            <template #actions="{ reminder }"><slot name="actions" :reminder="reminder" /></template>
          </ReminderReadingList>
        </details>
      </template>
      <ReminderReadingList v-else :reminders="category.reminders" compact :editable="editable" :selected-id="selectedId">
        <template #actions="{ reminder }"><slot name="actions" :reminder="reminder" /></template>
      </ReminderReadingList>
    </section>
  </div>
</template>

<style scoped>
.self-reminder-list {
  display: grid;
  gap: 16px;
}
.self-reminder-list h2,
.self-reminder-list h3 {
  margin: 0 0 4px;
  color: var(--navy);
  font-size: 1rem;
}
.self-reminder-list__group {
  margin-block: 8px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  padding-inline: 8px;
}
.self-reminder-list__group > summary {
  min-height: 44px;
  padding: 10px 6px;
  color: var(--navy);
  font-weight: 650;
  cursor: pointer;
  overflow-wrap: anywhere;
}
.self-reminder-list__group > summary:hover {
  color: var(--brand-strong);
}
</style>
