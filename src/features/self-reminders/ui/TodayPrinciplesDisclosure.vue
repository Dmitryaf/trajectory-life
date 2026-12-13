<script setup lang="ts">
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import type { SelfReminder } from '@/model/selfReminder';
import PrincipleGroups from './PrincipleGroups.vue';

defineProps<{ principles: readonly SelfReminder[] }>();
</script>

<template>
  <details data-disclosure class="mobile-principles">
    <summary><UiIcon name="journal" /> Мои принципы</summary>
    <div class="mobile-principles__content">
      <PrincipleGroups :reminders="principles" compact />
      <RouterLink to="/self-reminders#principle">Все принципы</RouterLink>
    </div>
  </details>
</template>

<style scoped>
.mobile-principles {
  grid-column: 1 / -1;
  min-width: 0;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}
.mobile-principles > summary {
  display: flex;
  min-height: 44px;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  color: var(--navy);
  font-weight: 700;
  list-style: none;
  cursor: pointer;
}
.mobile-principles > summary::-webkit-details-marker {
  display: none;
}
.mobile-principles > summary::after {
  width: 0.5rem;
  height: 0.5rem;
  margin-inline-start: auto;
  border: solid var(--brand-strong);
  border-width: 0 2px 2px 0;
  content: '';
  transform: rotate(-45deg);
  transition: transform var(--motion-base) var(--motion-ease);
}
.mobile-principles[open] > summary::after {
  transform: rotate(45deg);
}
.mobile-principles__content {
  padding: 0 12px 4px;
}
.mobile-principles__content > a {
  display: inline-flex;
  min-height: 44px;
  align-items: center;
  color: var(--brand-strong);
  text-underline-offset: 0.15em;
}
@media (min-width: 1280px) {
  .mobile-principles {
    display: none;
  }
}
</style>
