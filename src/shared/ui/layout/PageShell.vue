<script setup lang="ts">
defineOptions({ inheritAttrs: false });
withDefaults(defineProps<{ tag?: 'section' | 'main' | 'div' }>(), { tag: 'section' });
</script>

<template>
  <component :is="tag" class="page" v-bind="$attrs"><slot /></component>
</template>

<style scoped>
.page {
  min-width: 0;
  animation: page-in var(--motion-page) var(--motion-ease);
}
@keyframes page-in {
  from {
    opacity: 0.72;
  }
}

.page:has(> [data-cabin-atmosphere]) {
  --margin: clamp(14px, 3.2vw, 36px);
  border-radius: 8px 8px 16px 6px;
  padding-bottom: 20px;
  background:
    radial-gradient(ellipse at 2% 50%, var(--desk-fibre) 0.6px, transparent 1px) 0 0/7px 5px,
    radial-gradient(ellipse at 80% 60%, var(--desk-fibre) 0.5px, transparent 1.4px) 0 0/5px 9px,
    linear-gradient(90deg, var(--desk-rule), transparent 3px 6px, var(--desk-rule) 7px, transparent 8px 99%, var(--desk-fibre)),
    var(--desk-sheet);
  box-shadow:
    0 1px var(--line),
    0 3px var(--desk-sheet),
    0 4px var(--line),
    0 7px var(--desk-sheet),
    -3px 9px 0 2px var(--desk-binding),
    0 18px 52px var(--desk-shade);
}
.page:has(> [data-cabin-atmosphere]) :deep(h2) {
  font-family: var(--desk-type);
  letter-spacing: -0.02em;
}
.page:has(> [data-cabin-atmosphere]):not(.page--today) {
  padding-inline: var(--margin);
  padding-bottom: var(--margin);
}
.page:has(> [data-cabin-atmosphere]):not(.page--today) > :deep(.cabin-heading) {
  margin: 0 calc(-1 * var(--margin)) 20px;
}
.page:has(> [data-cabin-atmosphere]) :deep(.dashboard-card),
.page:has(> [data-cabin-atmosphere]) :deep(.review-card) {
  border-radius: 8px;
  box-shadow: none;
  background-color: var(--surface);
}
@media (max-width: 720px) {
  .page:has(> [data-cabin-atmosphere]):not(.page--today) {
    --margin: 8px;
  }
}
</style>
