<script setup lang="ts">
import CabinScene from '@/shared/ui/atmosphere/CabinScene.vue';
</script>

<template>
  <article class="auth-paper">
    <CabinScene still />
    <slot />
  </article>
</template>

<style scoped>
.auth-paper {
  --inset: 36px;
  position: relative;
  min-width: 0;
  overflow: hidden;
  padding: var(--inset);
  border: 1px solid var(--desk-rule);
  border-radius: 10px;
  background: var(--desk-sheet);
  box-shadow:
    -3px 4px var(--desk-binding),
    0 24px 60px var(--auth-gate-dialog-shadow);
}
.auth-paper :deep(.cabin-scene) {
  min-height: 100px;
  width: auto;
  margin: calc(-1 * var(--inset)) calc(-1 * var(--inset)) 16px;
  mask-image: linear-gradient(currentColor 65%, transparent);
}
.auth-paper :deep(:is(h1, h2, h3)) {
  font-family: var(--desk-type);
  font-weight: 400;
}
@media (max-width: 720px) {
  .auth-paper {
    --inset: 20px;
  }
}
</style>
