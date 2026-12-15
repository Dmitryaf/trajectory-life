<script setup lang="ts">
import RangeTabs from '@/shared/ui/navigation/RangeTabs.vue';
import type { RangeMonths } from '@/features/analytics/useChangeHistoryView';

defineProps<{
  modelValue: RangeMonths;
  options: Array<{ value: RangeMonths; label: string }>;
}>();
defineEmits<{ 'update:modelValue': [value: RangeMonths] }>();
</script>

<template>
  <RangeTabs
    class="history-range-tabs"
    role="group"
    aria-label="Период динамики"
    :style="{ '--periods': options.length, '--selected': options.findIndex((option) => option.value === modelValue) }"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :class="{ active: modelValue === option.value }"
      :aria-pressed="modelValue === option.value"
      @click="$emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </RangeTabs>
</template>

<style scoped>
.history-range-tabs {
  position: relative;
  width: fit-content;
  display: grid;
  grid-template-columns: repeat(var(--periods), 1fr);
  gap: 0;
  margin: 0;
  padding: 6px;
  border-radius: 10px;
  background: var(--desk-wash);
  box-shadow: inset 0 0 0 1px var(--desk-rule, var(--history-range-shadow));
}
.history-range-tabs::before {
  position: absolute;
  inset: 6px auto 6px 6px;
  width: calc((100% - 12px) / var(--periods));
  content: '';
  border-radius: 6px;
  background: var(--surface);
  box-shadow: 0 5px 14px var(--history-range-control-shadow);
  transform: translateX(calc(100% * var(--selected)));
  transition: transform var(--motion-base) var(--motion-ease);
}
.history-range-tabs button {
  position: relative;
  min-width: 112px;
  min-height: 48px;
  padding: 10px 14px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--desk-ink);
  cursor: pointer;
  font-weight: 750;
}
.history-range-tabs button:hover {
  background: var(--history-range-control-surface);
  color: var(--desk-accent);
}
.history-range-tabs button.active {
  background: transparent;
  color: var(--desk-accent);
}
@media (max-width: 720px) {
  .history-range-tabs {
    width: 100%;
    grid-template-columns: repeat(var(--periods), minmax(0, 1fr));
  }
  .history-range-tabs button {
    min-width: 0;
    padding: 10px 6px;
    font-size: 12px;
  }
}
</style>
