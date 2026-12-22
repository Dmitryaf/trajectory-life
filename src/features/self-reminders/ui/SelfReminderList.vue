<script setup lang="ts">
import { computed } from 'vue';
import ReminderReadingList from './ReminderReadingList.vue';
import { selfReminderCategories, type SelfReminder } from '@/model/selfReminder';
import { compareReminders } from '../collection';
import PrincipleGroups from './PrincipleGroups.vue';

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
</script>

<template>
  <div class="self-reminder-list">
    <section v-for="category in categories" :id="category.value" :key="category.value">
      <component :is="heading" v-if="!editable || categories.length > 1">{{ category.label }}</component>
      <PrincipleGroups
        v-if="category.value === 'principle' && category.reminders.some((r) => r.principleGroup)"
        class="self-reminder-list__principles"
        :reminders="category.reminders"
        :editable="editable"
        :selected-id="selectedId"
      >
        <template #actions="{ reminder }"><slot name="actions" :reminder="reminder" /></template>
      </PrincipleGroups>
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
.self-reminder-list__principles {
  margin-block-start: 10px;
}
</style>
