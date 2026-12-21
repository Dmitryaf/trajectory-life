<script setup lang="ts">
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import { useReviewReminders } from '../useReviewReminders';

const reminders = useReviewReminders()?.reminders;
</script>

<template>
  <section v-if="reminders?.length" class="review-invitations" aria-label="Доступные обзоры">
    <ul>
      <li v-for="reminder in reminders" :key="reminder.period">
        <RouterLink :to="reminder.to">
          <strong>{{ reminder.label }}</strong>
          <small>{{ reminder.dates }}</small>
          <UiIcon name="arrow-right" />
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.review-invitations ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.review-invitations a {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 18px;
  min-height: 44px;
  align-items: center;
  gap: 6px;
  border-top: 1px solid var(--desk-rule);
  padding: 6px 4px;
  color: var(--desk-leaf);
  text-decoration: none;
}
.review-invitations strong {
  font: 400 clamp(16px, 1.6vw, 19px)/1.2 var(--desk-type);
  color: var(--desk-ink);
}
.review-invitations small {
  color: var(--muted);
  font-size: 13px;
  text-align: right;
  text-wrap: balance;
}
.review-invitations a:is(:hover, :focus-visible) {
  background: var(--desk-wash);
}
.review-invitations a:is(:hover, :focus-visible) strong {
  text-decoration: underline;
  text-underline-offset: 4px;
}
</style>
