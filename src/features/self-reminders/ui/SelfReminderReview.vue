<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '@/stores/app';
import PeriodDetails from '@/features/reviews/ui/PeriodDetails.vue';
import ReminderReadingList from './ReminderReadingList.vue';
import SelfReminderList from './SelfReminderList.vue';
import { activeReminders } from '../collection';

const store = useAppStore();
const questions = computed(() => activeReminders(store.selfReminders, 'question'));
const notes = computed(() => activeReminders(store.selfReminders).filter((reminder) => reminder.category !== 'question'));
</script>

<template>
  <PeriodDetails v-if="questions.length" title="Вопросы месяца">
    <template #default="{ expanded }">
      <ReminderReadingList v-if="expanded" :reminders="questions" class="self-reminder-review" compact />
    </template>
  </PeriodDetails>
  <PeriodDetails v-if="notes.length" title="Перечитать напоминания">
    <template #default="{ expanded }">
      <div v-if="expanded" class="self-reminder-review">
        <p>Что сейчас особенно актуально? К чему хочется вернуться?</p>
        <SelfReminderList :reminders="notes" heading="h3" />
      </div>
    </template>
  </PeriodDetails>
</template>

<style scoped>
.self-reminder-review {
  padding-bottom: 10px;
}
.self-reminder-review > p {
  margin: 0 0 16px;
  color: var(--muted);
}
</style>
