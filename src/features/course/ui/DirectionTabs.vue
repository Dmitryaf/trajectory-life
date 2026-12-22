<script setup lang="ts">
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
defineProps<{ date?: string }>();
</script>
<template>
  <CabinHeading title="Мои ориентиры" :date="date" compact />
  <nav class="direction-tools" aria-label="Разделы ориентиров">
    <RouterLink to="/course">Направление</RouterLink>
    <RouterLink to="/self-reminders">Принципы и вопросы</RouterLink>
    <RouterLink to="/today/experiment">Эксперименты</RouterLink>
  </nav>
</template>
<style scoped>
.direction-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 0 20px;
  margin-block: 8px 18px;
  border-bottom: 1px solid var(--desk-rule);
}
a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  text-decoration: none;
  color: var(--muted);
  font-weight: 650;
  border-bottom: 2px solid transparent;
}
a[aria-current],
a:hover {
  color: var(--desk-ink);
  border-color: var(--desk-accent);
}
@media (max-width: 520px) {
  .direction-tools {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 4px;
  }
  a {
    font-size: 0.8125rem;
    line-height: 1.25;
    justify-content: center;
    text-align: center;
    overflow-wrap: anywhere;
    min-width: 0;
  }
}
</style>
