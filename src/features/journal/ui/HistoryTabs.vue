<script setup lang="ts">
import { todayKey } from '@/services/dates';
defineProps<{ observations?: boolean; month?: string; calendar?: boolean }>();
</script>
<template>
  <nav class="trend-sections" aria-label="Моя история">
    <RouterLink to="/more" :aria-current="!observations && !calendar ? 'page' : 'false'">Записи</RouterLink>
    <RouterLink to="/trends" :aria-current="observations ? 'page' : 'false'">Наблюдения</RouterLink>
    <RouterLink
      class="month-link"
      :aria-current="calendar ? 'page' : 'false'"
      :to="{ path: '/trends', query: { month: month || todayKey().slice(0, 7) } }"
      >По месяцам</RouterLink
    >
  </nav>
</template>
<style scoped>
.trend-sections {
  display: flex;
  align-items: center;
  gap: clamp(8px, 2vw, 24px);
  border-bottom: 1px solid var(--desk-rule);
  flex-wrap: wrap;
  margin: 8px 0 16px;
}
a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  text-decoration: none;
  font-weight: 650;
  color: var(--muted);
  border-bottom: 2px solid transparent;
}
a[aria-current='page'],
a:hover {
  border-color: var(--desk-accent);
  color: var(--desk-ink);
}
.month-link {
  margin-inline-start: auto;
  font-size: 0.875rem;
  color: var(--brand-strong);
}
@media (max-width: 440px) {
  a,
  .month-link {
    font-size: 0.8125rem;
  }
}
</style>
