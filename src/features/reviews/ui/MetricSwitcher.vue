<script setup lang="ts">
defineProps<{
  modelValue: string;
  options: Array<{ id: string; label: string }>;
  label: string;
}>();
defineEmits<{ 'update:modelValue': [value: string] }>();
</script>

<template>
  <div class="metric-switcher" role="group" :aria-label="label">
    <button
      v-for="option in options"
      :key="option.id"
      type="button"
      :class="{ active: modelValue === option.id }"
      :aria-pressed="modelValue === option.id"
      @click="$emit('update:modelValue', option.id)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.metric-switcher {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-control);
}
.metric-switcher button {
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--metric-switcher-border);
  border-radius: 12px;
  background: var(--metric-switcher-surface);
  color: var(--metric-switcher-text);
  cursor: pointer;
  font-size: 12px;
  font-weight: 800;
  transition-duration: var(--motion-base);
}
.metric-switcher button:not(.active):hover {
  border-color: var(--chip-selected-border);
  background: var(--surface-soft);
}
.metric-switcher button.active {
  border-color: var(--accent);
  background: var(--metric-switcher-active-surface);
  color: var(--metric-switcher-active-text);
}
</style>
