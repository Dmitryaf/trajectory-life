<script setup lang="ts">
import { computed, nextTick, watch } from 'vue';
import type { SelfReminder } from '@/model/selfReminder';

const props = defineProps<{ reminders: readonly SelfReminder[]; compact?: boolean; editable?: boolean; selectedId?: string }>();

function revealQuestion(event: Event) {
  const row = event.currentTarget as HTMLDetailsElement;
  if (!row.open || !props.editable) {
    return;
  }
  const action = row.querySelector<HTMLElement>('.answers summary');
  if (!action) {
    return;
  }
  const nav = document.querySelector('.bottom-nav')?.getBoundingClientRect();
  const limit = nav && nav.top > window.innerHeight / 2 ? nav.top : window.innerHeight;
  const box = action.getBoundingClientRect();
  if (box.bottom > limit && box.top < window.innerHeight) {
    action.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
}

function shortText(text: string) {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  return firstLine.length > 100 ? `${firstLine.slice(0, 100).trimEnd()}…` : firstLine;
}

const rows = computed(() =>
  props.reminders.map((reminder) => {
    const label = reminder.title || shortText(reminder.text);
    return { reminder, label, expandable: props.editable || (label !== reminder.text && (props.compact || Boolean(reminder.title))) };
  }),
);
watch(
  () => (props.selectedId && rows.value.some(({ reminder }) => reminder.id === props.selectedId) ? props.selectedId : undefined),
  async (id) => {
    if (!id) {
      return;
    }
    await nextTick();
    const summary = document.getElementById(`reminder-entry-${id}`)?.querySelector('summary');
    summary?.focus({ preventScroll: true });
    summary?.scrollIntoView({ block: 'nearest' });
  },
  { immediate: true, flush: 'post' },
);
</script>

<template>
  <ul class="reminder-reading-list">
    <li v-for="{ reminder, label, expandable } in rows" :id="editable ? `reminder-entry-${reminder.id}` : undefined" :key="reminder.id">
      <details v-if="expandable" data-disclosure :open="selectedId === reminder.id" @toggle="revealQuestion">
        <summary>
          <span>{{ label }}</span>
        </summary>
        <p v-if="label !== reminder.text">{{ reminder.text }}</p>
        <slot name="actions" :reminder="reminder" />
      </details>
      <p v-else>{{ reminder.text }}</p>
    </li>
  </ul>
</template>

<style scoped>
.reminder-reading-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.reminder-reading-list li + li {
  border-top: 1px solid var(--line-soft);
}
.reminder-reading-list summary,
.reminder-reading-list p {
  margin: 0;
  overflow-wrap: anywhere;
}
.reminder-reading-list summary {
  position: relative;
  min-height: 44px;
  padding: 10px 6px;
  border-radius: 6px;
  color: var(--brand-strong);
  font-weight: 650;
  cursor: pointer;
}
.reminder-reading-list summary:hover {
  background: var(--surface-soft);
}
.reminder-reading-list p {
  padding: 8px 6px;
  color: var(--text);
  line-height: 1.5;
  white-space: pre-wrap;
}
.reminder-reading-list details:not([open]) summary span {
  display: inline-block;
  max-width: calc(100% - 1.75rem);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
}
</style>
