<script setup lang="ts">
defineProps<{ dailyNotes: boolean; weekReviews: boolean }>();
</script>

<template>
  <nav v-if="dailyNotes || weekReviews" class="month-section-links" aria-label="Записи и выводы месяца">
    <a v-if="dailyNotes" href="#month-daily-notes">Записи по дням</a>
    <a v-if="weekReviews" href="#month-week-reviews">Недельные выводы</a>
  </nav>
</template>

<style scoped>
.month-section-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-control);
  margin: 0 0 16px;
}
.month-section-links > a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--brand-strong);
  font-weight: 700;
  padding: 8px 12px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--surface);
  font-size: 0.875rem;
  text-decoration: none;
}
.month-section-links > a:hover {
  background: var(--surface-success);
}
</style>
