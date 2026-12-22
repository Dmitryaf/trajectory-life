<script setup lang="ts">
import { ref } from 'vue';
import PageHeading from '../layout/PageHeading.vue';
import CabinScene from './CabinScene.vue';

defineProps<{ title: string; date?: string; summary?: string; compact?: boolean }>();
const still = ref(false);
</script>

<template>
  <PageHeading class="cabin-heading" :class="{ 'cabin-heading--compact': compact }" data-cabin-atmosphere>
    <div class="cabin-heading__content">
      <h1>{{ title }}</h1>
      <p v-if="summary">{{ summary }}</p>
      <slot />
    </div>
    <CabinScene :date="date" :immersive="!compact" :still="still" />
    <button
      class="cabin-motion"
      type="button"
      :aria-label="still ? 'Оживить пейзаж' : 'Остановить движение пейзажа'"
      :title="still ? 'Оживить пейзаж' : 'Остановить движение пейзажа'"
      @click="still = !still"
    >
      <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
        <path v-if="still" d="M4 2L14 8 4 14Z" />
        <path v-else d="M4 2H7V14H4ZM9 2H12V14H9Z" />
      </svg>
    </button>
  </PageHeading>
</template>

<style scoped>
.cabin-heading {
  --focus-ring: var(--cabin-focus);
  --mint: var(--cabin-focus);

  display: grid;
  position: relative;
  grid-template-columns: minmax(0, 42%) minmax(0, 58%);
  min-height: 0;
  align-items: stretch;
  gap: 0;
  overflow: clip;
  margin: 6px 0 0;
  border: 1px solid var(--cabin-line);
  border-radius: 8px 8px 0 0;
  background: linear-gradient(110deg, var(--desk-fold), transparent 30%), var(--cabin-heading);
}
.cabin-heading__content {
  display: grid;
  min-width: 0;
  align-content: center;
  gap: 6px;
  padding: 20px 4px 20px clamp(18px, 3vw, 44px);
}
.cabin-heading:not(.cabin-heading--compact) .cabin-heading__content {
  gap: 14px;
}
.cabin-heading h1 {
  margin: 0;
  color: var(--cabin-text);
  font-size: clamp(33px, 4.4vw, 56px);
  line-height: 1.05;
  letter-spacing: -0.035em;
  font-family: var(--desk-type);
  font-weight: 400;
  text-wrap: balance;
}
.cabin-heading.page-heading--historical h1,
.cabin-heading--compact h1 {
  font-size: clamp(28px, 3.5vw, 45px);
}
.cabin-heading p {
  margin: 0;
  color: var(--cabin-secondary);
}
.cabin-heading--compact .cabin-heading__content {
  padding-block: 20px;
}
.cabin-heading :deep(.cabin-scene) {
  mask-image: linear-gradient(90deg, transparent, currentColor 29%);
}
.cabin-heading--compact :deep(.cabin-scene) {
  min-height: 144px;
}
@media (max-width: 720px) {
  .cabin-heading {
    grid-template-columns: minmax(0, 1fr);
    margin-bottom: 0;
  }
  .cabin-heading__content {
    padding: 8px 16px 14px;
  }
  .cabin-heading:not(.cabin-heading--compact) .cabin-heading__content {
    gap: 8px;
  }
  .cabin-heading h1,
  .cabin-heading.page-heading--historical h1 {
    font-size: 32px;
  }
  .cabin-heading--compact .cabin-heading__content {
    padding-block: 8px 12px;
  }
  .cabin-heading :deep(.cabin-scene) {
    grid-row: 1;
    min-height: clamp(94px, 31vw, 115px);
    mask-image: linear-gradient(currentColor 80%, transparent);
  }
  .cabin-heading--compact :deep(.cabin-scene) {
    min-height: 90px;
  }
  .cabin-heading .cabin-motion {
    top: 8px;
    right: 8px;
    bottom: auto;
  }
}
.cabin-motion {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: grid;
  place-items: center;
  height: 38px;
  width: 38px;
  border-radius: 50%;
  border: 1px solid var(--cabin-secondary);
  background: color-mix(in srgb, var(--cabin-heading) 78%, transparent);
  color: var(--cabin-text);
  cursor: pointer;
}
.cabin-motion:hover {
  background: var(--cabin-control);
}
@media (prefers-reduced-motion: reduce) {
  .cabin-motion {
    display: none;
  }
}
</style>
