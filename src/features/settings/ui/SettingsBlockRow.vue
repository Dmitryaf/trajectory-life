<script setup lang="ts">
defineProps<{
  label: string;
  active: boolean;
  saving: boolean;
  optionsId?: string;
  expanded?: boolean;
}>();

defineEmits<{ toggle: []; disclose: [] }>();
</script>

<template>
  <div class="settings-block-row">
    <h3>{{ label }}</h3>
    <button
      v-if="optionsId"
      type="button"
      class="settings-block-row__details"
      :aria-label="`${expanded ? 'Свернуть' : 'Настроить'}: ${label}`"
      :aria-controls="optionsId"
      :aria-expanded="expanded"
      @click="$emit('disclose')"
    >
      {{ expanded ? 'Свернуть' : 'Настроить' }}
    </button>
    <slot
      ><button
        type="button"
        role="switch"
        class="settings-block-row__switch"
        :aria-label="`Показывать в ежедневной записи: ${label}`"
        :aria-checked="active"
        :disabled="saving"
        @click="$emit('toggle')"
      >
        <span aria-hidden="true"></span></button
    ></slot>
  </div>
</template>

<style scoped>
.settings-block-row :deep(select) {
  grid-column: 3;
}
@media (max-width: 540px) {
  .settings-block-row:has(select) {
    grid-template-columns: 1fr auto;
  }
  .settings-block-row :deep(select) {
    grid-column: 1/-1;
    width: 100%;
  }
}
.settings-block-row {
  display: grid;
  min-height: 60px;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding-block: 4px;
}
.settings-block-row h3 {
  margin: 0;
  color: var(--navy);
  font-size: 1rem;
  font-weight: 720;
  overflow-wrap: anywhere;
}
.settings-block-row__details,
.settings-block-row__switch {
  min-height: 44px;
  border: 0;
  cursor: pointer;
  background: transparent;
}
.settings-block-row__details {
  min-width: 5rem;
  padding-inline: 3px;
  color: var(--muted);
  font-size: 0.875rem;
  font-weight: 650;
}
.settings-block-row__details:hover,
.settings-block-row__details[aria-expanded='true'] {
  color: var(--accent-dark);
}
.settings-block-row__switch {
  grid-column: 3;
  display: grid;
  place-items: center;
  padding: 0;
}
.settings-block-row__switch span {
  display: flex;
  width: 38px;
  height: 22px;
  align-items: center;
  padding: 2px;
  border: 1px solid var(--muted);
  border-radius: 999px;
  background: var(--surface-soft);
  transition: var(--control-transition);
}
.settings-block-row__switch span::after {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--muted);
  content: '';
  transition:
    transform var(--motion-base) var(--motion-ease),
    background-color var(--motion-fast) var(--motion-ease);
}
.settings-block-row__switch[aria-checked='true'] span {
  border-color: var(--accent-dark);
  background: var(--accent-dark);
}
.settings-block-row__switch[aria-checked='true'] span::after {
  background: var(--surface);
  transform: translateX(100%);
}
.settings-block-row__switch:disabled {
  cursor: wait;
  opacity: 0.65;
}
</style>
