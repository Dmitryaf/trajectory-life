<script setup lang="ts">
import { ref, useId } from 'vue';

const hintId = useId();
const hintOpen = ref(false);

defineProps<{
  hint?: string;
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
    <div class="block-title">
      <h3>{{ label }}</h3>
      <span v-if="hint" class="block-help" @mouseenter="hintOpen = true" @mouseleave="hintOpen = false">
        <button
          type="button"
          :aria-label="'Что это значит? ' + label"
          :aria-describedby="hintId"
          @focus="hintOpen = true"
          @click="hintOpen = true"
          @blur="hintOpen = false"
          @keydown.esc.stop="hintOpen = false"
        >
          <span aria-hidden="true">?</span>
        </button>
        <span v-show="hintOpen" :id="hintId" role="tooltip">{{ hint }}</span>
      </span>
    </div>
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
.block-title {
  position: relative;
  display: flex;
  align-items: flex-start;
  min-width: 0;
}
.block-help button {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin-block: -9px;
  background: transparent;
  cursor: help;
  border: 0;
  color: var(--brand-strong);
}
.block-help button span {
  border: 1px solid currentColor;
  border-radius: 50%;
  font-size: 13px;
  line-height: 17px;
  width: 19px;
  font-weight: 700;
}
.block-help [role='tooltip'] {
  position: absolute;
  z-index: 3;
  bottom: 100%;
  left: 0;
  width: min(100%, 22rem);
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
  color: var(--navy);
  padding: 12px 16px;
  line-height: 1.5;
  font-size: 14px;
  box-shadow: 0 6px 16px var(--account-menu-shadow);
}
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
