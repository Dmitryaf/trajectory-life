<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useReviewReminders } from '../useReviewReminders';
import type { ReviewPeriod } from '../periods';
const props = defineProps<{ period: ReviewPeriod; start: string }>();
const context = useReviewReminders();
const invitation = computed(() => context?.reminders.value.find((item) => item.period === props.period && item.start === props.start));
</script>
<template>
  <div class="review-desk"><slot /></div>
  <div class="desk-foot">
    <RouterLink to="/trends">Наблюдения →</RouterLink>
    <button v-if="invitation" type="button" @click="context?.dismiss(invitation)">
      Скрыть ссылку на «Сегодня» до {{ period === 'week' ? 'следующей недели' : 'следующего месяца' }}
    </button>
  </div>
</template>
<style scoped>
.review-desk {
  --desk-leaf: var(--desk-accent);
  --brand-strong: var(--desk-accent);
  --navy: var(--desk-ink);
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 24px 32px;
  padding: 24px 0;
  border-block: 1px solid var(--desk-rule);
  align-items: start;
  color: var(--desk-ink);
  overflow-wrap: anywhere;
}
.desk-foot {
  margin: 12px 0;
}
.desk-foot :is(a, button) {
  font-size: 14px;
  color: var(--desk-accent);
  text-decoration: none;
  padding: 8px;
}
.desk-foot button {
  background: none;
  border: 0;
  cursor: pointer;
  min-height: 44px;
}
.desk-foot :is(a, button):hover {
  background: var(--desk-wash);
}
.review-desk :deep(.my-page) {
  min-width: 0;
}
.review-desk :deep(.my-page > [id$='-review']) {
  scroll-margin-top: 118px;
}
.review-desk :deep(.my-page .period-details) {
  border: 0;
  border-radius: 0;
  background: none;
  margin-bottom: 12px;
}
.review-desk :deep(.my-page .period-details > summary) {
  padding: 12px 0;
  color: var(--desk-accent);
}
.review-desk :deep(.my-page .period-details > summary:hover) {
  background: var(--desk-wash);
}
.review-desk:has(.period-analysis-card details[open]) :deep(.sources),
.review-desk:has(.period-analysis-card details[open]) :deep(.my-page) {
  grid-column: 1/-1;
  border: none;
  padding-left: 0;
}
@media (max-width: 850px) {
  .review-desk {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    padding-block: 16px;
  }
}
@media (max-width: 600px) {
  .review-desk {
    margin-inline: 8px;
  }
}
</style>
