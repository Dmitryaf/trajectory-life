<script setup lang="ts">
import CabinScene from '../atmosphere/CabinScene.vue';

defineOptions({ inheritAttrs: false });
withDefaults(defineProps<{ inner?: boolean; tag?: 'section' | 'main' | 'div' }>(), { tag: 'section' });
</script>

<template>
  <component :is="tag" class="page" v-bind="$attrs" :class="{ 'page--inner': inner }">
    <div v-if="inner" class="page-landscape" data-cabin-atmosphere aria-hidden="true">
      <CabinScene still />
    </div>
    <slot />
  </component>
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
    linear-gradient(98deg, var(--desk-fold), transparent 5%, transparent 77%, var(--desk-fold)),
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
.page--inner {
  position: relative;
  padding-top: 16px;
  min-height: 260px;
}
.page-landscape {
  position: absolute;
  overflow: clip;
  top: 0;
  right: 0;
  width: min(46%, 350px);
  height: 82px;
  border-top-right-radius: 8px;
  pointer-events: none;
  mask-image: radial-gradient(ellipse 96% 98% at 92% 0, currentColor 44%, transparent 100%);
}
.page-landscape :deep(.cabin-scene) {
  min-height: 100%;
}
.page--inner :deep(h1) {
  font: 400 clamp(29px, 3.5vw, 42px) / 1.12 var(--desk-type);
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
}
.page--inner :deep(h2) {
  font-weight: 400;
  font-size: clamp(21px, 2vw, 26px);
}
@media (max-width: 720px) {
  .page--inner {
    padding-top: 10px;
  }
  .page-landscape {
    width: 42%;
    height: 58px;
  }
}
</style>
