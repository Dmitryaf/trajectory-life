<script setup lang="ts">
import FormFieldLabel from './FormFieldLabel.vue';

defineProps<{ modelValue: number | null; label: string; lowLabel: string; highLabel: string }>();
defineEmits<{ 'update:modelValue': [value: number] }>();
</script>

<template>
  <div>
    <FormFieldLabel tag="span">{{ label }}</FormFieldLabel>
    <div class="scale-picker" role="group" :aria-label="label">
      <button
        v-for="value in 5"
        :key="value"
        type="button"
        class="scale-picker__item"
        :class="{ 'scale-picker__item--selected': modelValue === value }"
        :aria-pressed="modelValue === value"
        @click="$emit('update:modelValue', value)"
      >
        {{ value }}
      </button>
      <span v-if="modelValue" aria-hidden="true" class="scale-picker__marker" :style="{ '--position': modelValue - 1 }">
        <svg :key="modelValue" viewBox="0 0 32 10" width="32" height="10" fill="none" stroke="currentColor">
          <path d="M2 5h8m12 0h8" stroke-linecap="round" />
          <path d="m16 0 1.5 3.5L21 5l-3.5 1.5L16 10l-1.5-3.5L11 5l3.5-1.5Z" fill="currentColor" stroke="none" />
        </svg>
      </span>
    </div>
    <div class="scale-picker__labels">
      <span>{{ lowLabel }}</span
      ><span>{{ highLabel }}</span>
    </div>
  </div>
</template>

<style scoped>
.scale-picker {
  --gap: 6px;
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--gap);
}
.scale-picker__item {
  height: 44px;
  padding: 0 0 5px;
  border: 1px solid var(--line);
  border-radius: 11px;
  background: var(--scale-option-surface);
  color: var(--scale-option-text);
  cursor: pointer;
  font-weight: 750;
}
.scale-picker__item--selected {
  border-color: var(--brand-surface-soft);
  background: linear-gradient(160deg, var(--brand-surface-soft), var(--brand-surface));
  color: var(--text-inverse);
  box-shadow: 0 5px 12px var(--scale-option-shadow);
}
.scale-picker__marker {
  position: absolute;
  left: 0;
  bottom: 3px;
  width: calc((100% - 4 * var(--gap)) / 5);
  display: grid;
  place-items: center;
  transform: translateX(calc(var(--position) * (100% + var(--gap))));
  color: var(--cabin-focus);
  pointer-events: none;
}
@media (hover: hover) {
  .scale-picker__item:not(.scale-picker__item--selected):hover {
    border-color: var(--accent-dark);
    color: var(--accent-dark);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .scale-picker__marker {
    transition: transform var(--motion-layout) var(--motion-ease);
  }
  .scale-picker__marker svg {
    animation: mark-selection 360ms var(--motion-ease);
  }
}
@keyframes mark-selection {
  from {
    transform: scaleX(0.35);
    opacity: 0.4;
  }
  70% {
    transform: scaleX(1.1);
  }
}
.scale-picker__labels {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  color: var(--scale-option-muted);
  font-size: 12px;
}
</style>
