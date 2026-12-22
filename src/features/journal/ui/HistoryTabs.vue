<script setup lang="ts">
import type { HistoryState } from 'vue-router';
defineProps<{ observations?: boolean; chartState?: HistoryState }>();
</script>
<template>
  <nav class="trend-sections" aria-label="Моя история">
    <RouterLink to="/more" :aria-current="!observations ? 'page' : 'false'">Дневник</RouterLink>
    <RouterLink :to="{ path: '/trends', state: chartState }" :aria-current="observations ? 'page' : 'false'">Наблюдения</RouterLink>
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
@media (max-width: 440px) {
  a {
    font-size: 0.875rem;
  }
}
</style>
