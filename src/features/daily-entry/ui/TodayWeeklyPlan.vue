<script setup lang="ts">
import { RouterLink } from 'vue-router';
import TodaySelectedPrinciple from '@/features/scheduled-reminders/ui/TodaySelectedPrinciple.vue';
defineProps<{ decision: string; plan: string; period: string; source: string; hash?: string }>();
</script>

<template>
  <section v-if="decision || plan" id="weekly-decision" class="today-weekly-plan" aria-label="Текущий план недели">
    <h2>{{ decision ? 'Моё решение' : 'Мой план' }} на {{ period }}</h2>
    <p>{{ decision || plan }}</p>
    <p v-if="decision && plan && decision !== plan">{{ plan }}</p>
    <div class="today-weekly-plan__links">
      <RouterLink :to="source">Из обзора прошлой недели</RouterLink>
      <RouterLink to="/settings#reminder-settings">Настроить напоминание</RouterLink>
    </div>
  </section>
  <TodaySelectedPrinciple :open="hash === '#selected-principle'" />
</template>

<style scoped>
.today-weekly-plan {
  grid-column: 1 / -1;
  min-width: 0;
  padding: 12px 16px;
  border-inline-start: 3px solid var(--accent-dark);
  background: var(--surface-soft);
  overflow-wrap: anywhere;
  scroll-margin-top: 85px;
}
.today-weekly-plan h2 {
  margin: 0;
  color: var(--navy);
  font-size: 1rem;
}
.today-weekly-plan p {
  margin: 6px 0;
  white-space: pre-wrap;
}
.today-weekly-plan a {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  color: var(--brand-strong);
}
.today-weekly-plan__links {
  display: flex;
  flex-wrap: wrap;
  gap: 0 18px;
}
</style>
