<script setup lang="ts">
import { RouterLink } from 'vue-router';
defineProps<{ decision: string; plan: string; period: string; source: string; hash?: string }>();
</script>

<template>
  <section id="weekly-decision" aria-label="Текущий план недели">
    <details :open="hash === '#weekly-decision'">
      <summary class="focus-strip">
        <small>На этой неделе для меня важно</small>
        <span>{{ decision || plan }}</span>
      </summary>
      <div class="weekly-details">
        <p v-if="decision && plan && decision !== plan">{{ plan }}</p>
        <small>{{ period }}</small>
        <RouterLink :to="source">Из обзора прошлой недели</RouterLink>
        <RouterLink to="/settings#reminder-settings">Настроить напоминание</RouterLink>
      </div>
    </details>
  </section>
</template>

<style scoped>
#weekly-decision {
  scroll-margin-top: 85px;
}
summary {
  display: grid;
  position: relative;
  gap: 5px;
  padding: 14px 42px 14px 16px;
  background: linear-gradient(100deg, var(--desk-focus), transparent);
  border-bottom: 1px solid var(--desk-rule);
  cursor: pointer;
  list-style: none;
  color: var(--desk-ink);
}
summary::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 4px;
  height: 100%;
  background: var(--desk-fold);
}
summary::-webkit-details-marker {
  display: none;
}
summary::after {
  content: '';
  position: absolute;
  right: 18px;
  top: calc(50% - 6px);
  width: 8px;
  height: 8px;
  border: solid var(--desk-leaf);
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
details[open] summary::after {
  transform: rotate(225deg);
  top: 50%;
}
summary small {
  font-size: 13px;
  font-weight: 700;
  color: var(--desk-leaf);
}
summary span,
p {
  font: 400 18px/1.35 var(--desk-type);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
details:not([open]) span {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.weekly-details {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 8px 16px;
  background: var(--desk-wash);
}
p {
  margin: 0;
  width: 100%;
}
a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--desk-leaf);
  font-size: 14px;
  text-decoration: none;
  padding: 0 6px;
  border-radius: 6px;
}
a:is(:hover, :focus-visible, :active) {
  background: var(--desk-sheet);
}
</style>
