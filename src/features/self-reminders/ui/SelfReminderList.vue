<script setup lang="ts">
import { computed } from 'vue';
import PrincipleSection from './PrincipleSection.vue';
import ReminderReadingList from './ReminderReadingList.vue';
import { selfReminderCategories, type SelfReminder } from '@/model/selfReminder';
import { compareReminders } from '../collection';

const props = withDefaults(
  defineProps<{
    reminders: readonly SelfReminder[];
    heading?: 'h2' | 'h3';
    editable?: boolean;
    manageSections?: boolean;
    selectedId?: string;
  }>(),
  { heading: 'h2', selectedId: undefined },
);
function groups(rows: SelfReminder[]) {
  const sections = new Map<string, SelfReminder[]>();
  for (const row of rows) {
    const name = row.section ?? '';
    if (!sections.has(name)) {
      sections.set(name, []);
    }
    sections.get(name)!.push(row);
  }
  return [...sections].sort(([a], [b]) => a.localeCompare(b, 'ru'));
}
const categories = computed(() => {
  return selfReminderCategories
    .map((category) => ({
      ...category,
      groups: groups(props.reminders.filter((reminder) => reminder.category === category.value).sort(compareReminders)),
    }))
    .filter((category) => category.groups.length);
});
</script>

<template>
  <div class="self-reminder-list">
    <section v-for="category in categories" :id="category.value" :key="category.value">
      <component :is="heading" v-if="!editable || categories.length > 1">{{ category.label }}</component>
      <div v-for="[name, rows] in category.groups" :key="name" class="reminder-group">
        <PrincipleSection v-if="name && manageSections" :name="name" />
        <h3 v-else-if="name || category.groups.length > 1">{{ name || 'Без раздела' }}</h3>
        <ReminderReadingList :reminders="rows" compact :editable="editable" :selected-id="selectedId">
          <template #actions="{ reminder }"><slot name="actions" :reminder="reminder" /></template>
        </ReminderReadingList>
      </div>
    </section>
  </div>
</template>

<style scoped>
.reminder-group + .reminder-group {
  margin-top: 24px;
}
.reminder-group {
  overflow-wrap: anywhere;
}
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
</style>
