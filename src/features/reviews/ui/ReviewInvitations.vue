<script setup lang="ts">
import { addDays, formatDate } from '@/services/dates';
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import { useReviewReminders } from '../useReviewReminders';

const reminders = useReviewReminders()?.reminders;
function shortPeriod(period: string, start: string) {
  if (period === 'month') {
    return formatDate(start, { month: 'long' });
  }
  const end = addDays(start, 6);
  const from = start.slice(0, 7) === end.slice(0, 7) ? Number(start.slice(-2)) : formatDate(start, { day: 'numeric', month: 'short' });
  return from + '–' + formatDate(end, { day: 'numeric', month: 'short' });
}
</script>

<template>
  <section v-if="reminders?.length" class="review-invitations" aria-label="Доступные обзоры">
    <ul>
      <li v-for="reminder in reminders" :key="reminder.period">
        <RouterLink :to="reminder.to" :aria-label="reminder.label + ' · ' + reminder.dates">
          <strong>{{ reminder.label }}</strong>
          <small>{{ shortPeriod(reminder.period, reminder.start) }}</small>
          <UiIcon name="arrow-right" />
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.review-invitations {
  position: absolute;
  max-width: calc(58% - 85px);
  z-index: 1;
  top: 0;
  right: 8%;
  filter: drop-shadow(0 3px 4px var(--desk-shade));
}
ul {
  list-style: none;
  overflow-wrap: anywhere;
  margin: 0;
  padding: 0 6px 15px;
  box-shadow: inset 0 3px 6px color-mix(in srgb, var(--review-ribbon-ink) 14%, transparent);
  display: flex;
  background: linear-gradient(100deg, var(--review-ribbon-edge), var(--review-ribbon) 45%, var(--review-ribbon-edge));
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 9px), 0 100%);
}
li + li {
  border-left: 1px solid color-mix(in srgb, var(--review-ribbon-ink) 24%, transparent);
}
a {
  display: grid;
  grid-template-columns: auto 14px;
  align-items: center;
  gap: 4px;
  min-height: 62px;
  padding: 10px 12px 6px;
  color: var(--review-ribbon-ink);
  text-decoration: none;
  transition: var(--control-transition);
}
strong {
  grid-column: 1/-1;
  font: 400 18px/1.3 var(--desk-type);
}
small {
  font-size: 13px;
  font-weight: 600;
}
ul:has(a:is(:hover, :focus-visible)) {
  filter: brightness(1.09) saturate(1.12);
}
ul:has(a:active) {
  filter: brightness(0.94);
}
a:is(:hover, :focus-visible) {
  color: var(--review-ribbon-ink);
}
a:focus-visible {
  outline: 2px solid var(--review-ribbon-ink);
  outline-offset: -3px;
}
@media (prefers-reduced-motion: no-preference) {
  ul,
  a :deep(.ui-icon) {
    transition:
      filter 160ms ease,
      transform 160ms ease;
  }
  a:is(:hover, :focus-visible) :deep(.ui-icon) {
    transform: translateX(3px);
  }
  .review-invitations {
    animation: unfurl 560ms var(--motion-ease) both;
  }
  @keyframes unfurl {
    from {
      transform: translateY(-13px);
      opacity: 0;
    }
    to {
      transform: translateY(0);
      opacity: 1;
    }
  }
}
@media (max-width: 720px) {
  .review-invitations {
    right: auto;
    left: 4%;
    max-width: calc(96% - 52px);
  }
  a {
    padding: 8px 6px 5px;
    min-height: 54px;
  }
  strong {
    font-size: 15px;
  }
  small {
    font-size: 12px;
  }
}
</style>
