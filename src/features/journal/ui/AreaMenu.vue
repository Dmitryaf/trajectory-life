<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { unassignedResultArea, type ResultRecord } from '@/types';
type Area = ResultRecord['area'];
const value = defineModel<Area>({ required: true });
const props = defineProps<{ options: { id: Area; label: string }[]; disabled: boolean }>();
const label = computed(() =>
  value.value === unassignedResultArea ? '＋ Область' : props.options.find((item) => item.id === value.value)?.label,
);
const button = ref<HTMLButtonElement>();
const menu = ref<HTMLDialogElement>();
const id = useId();
function open() {
  const el = menu.value;
  if (!button.value || !el) {
    return;
  }
  const box = button.value.getBoundingClientRect();
  const below = innerHeight - box.bottom;
  el.style.setProperty('--left', Math.max(12, Math.min(box.left, innerWidth - 300)) + 'px');
  el.style.setProperty('--top', below >= box.top ? box.bottom + 6 + 'px' : 'auto');
  el.style.setProperty('--bottom', below >= box.top ? 'auto' : innerHeight - box.top + 6 + 'px');
  el.style.setProperty('--room', Math.max(below, box.top) - 20 + 'px');
  el.showModal();
  el.querySelector<HTMLInputElement>('input:checked')?.focus();
}
function move(e: KeyboardEvent) {
  if (!menu.value || !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
    return;
  }
  e.preventDefault();
  const options = Array.from(menu.value.querySelectorAll('input'));
  const index = options.indexOf(e.target as HTMLInputElement);
  const step = ['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1;
  const position = (index + step + options.length) % options.length;
  const next = e.key === 'Home' ? 0 : position;
  options[e.key === 'End' ? options.length - 1 : next]?.focus();
}
function choose(next: Area) {
  value.value = next;
  menu.value?.close();
}
</script>
<template>
  <button
    ref="button"
    type="button"
    class="area-choice"
    aria-haspopup="dialog"
    :aria-label="'Область жизни · ' + label"
    :disabled="disabled"
    @click="open"
  >
    {{ label }}
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="m4 6 4 4 4-4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>
  <dialog ref="menu" :aria-labelledby="id" @keydown="move" @click.self="menu?.close()">
    <div class="paper-menu">
      <header><strong :id="id">Область жизни</strong><button type="button" aria-label="Закрыть" @click="menu?.close()">×</button></header>
      <label v-for="opt in options" :key="opt.id">
        <input type="radio" :name="id" :checked="value === opt.id" @click="choose(opt.id)" @keydown.enter.prevent="choose(opt.id)" />{{
          opt.label
        }}
      </label>
    </div>
  </dialog>
</template>
<style scoped>
button,
label {
  cursor: pointer;
}
.area-choice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 14px;
  min-height: 44px;
  max-width: 100%;
  overflow-wrap: anywhere;
  border-radius: 12px;
  border: 1px solid var(--desk-leaf);
  background: var(--surface);
  color: var(--desk-ink);
  font-weight: 650;
}
.area-choice svg {
  flex: none;
}
.area-choice:enabled:hover,
.area-choice:focus-visible {
  background: var(--surface-soft);
  border-color: var(--desk-accent);
}
dialog {
  position: fixed;
  inset: var(--top) auto var(--bottom) var(--left);
  margin: 0;
  padding: 0;
  width: min(288px, calc(100vw - 24px));
  max-height: min(420px, var(--room));
  border: 1px solid var(--desk-rule);
  border-radius: 14px;
  background: var(--desk-sheet);
  color: var(--desk-ink);
  box-shadow: 0 12px 40px var(--desk-rule);
  overscroll-behavior: contain;
}
dialog::backdrop {
  background: transparent;
}
.paper-menu {
  padding: 0 8px 8px;
}
header,
label {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 44px;
  padding: 6px 10px;
}
header {
  position: sticky;
  top: 0;
  background: var(--desk-sheet);
  justify-content: space-between;
  border-bottom: 1px solid var(--desk-rule);
}
header button {
  background: transparent;
  border: 0;
  color: inherit;
  font-size: 1.5rem;
  width: 44px;
  min-height: 44px;
}
label {
  overflow-wrap: anywhere;
  font-weight: 500;
  scroll-margin-top: 58px;
}
label:is(:hover, :focus-within, :has(:checked)) {
  background: var(--desk-wash);
}
input {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  accent-color: var(--brand-strong);
}
@media (max-width: 600px) {
  dialog {
    inset: auto 0 0;
    margin-inline: auto;
    width: 100%;
    max-width: 100%;
    border-radius: 18px 18px 0 0;
    max-height: 70dvh;
    padding-bottom: env(safe-area-inset-bottom);
  }
  dialog::backdrop {
    background: color-mix(in srgb, var(--navy) 25%, transparent);
  }
}
</style>
