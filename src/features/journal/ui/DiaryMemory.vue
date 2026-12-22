<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { cloudLocked } from '@/services/cloudProtection';
import { memoryForDay, useMemoryPreference } from '../memory';

const props = defineProps<{ today: string }>();
const store = useAppStore();
const auth = useAuthStore();
const owner = computed(() => auth.session?.user.id ?? (auth.requiresAuth ? '' : 'local'));
const { enabled, preference, save, failed, lastPeriod, markPeriod } = useMemoryPreference(() => owner.value);
const originalOwner = owner.value;
const box = ref<HTMLElement>();
const open = ref(false);
async function toggle() {
  open.value = !open.value;
  await nextTick();
  if (open.value) {
    box.value?.scrollIntoView?.({ block: 'nearest' });
  }
}
const visible = ref(!document.hidden);
const item = computed(() => {
  if (
    !owner.value ||
    owner.value !== originalOwner ||
    !store.loaded ||
    !enabled.value ||
    preference.value === props.today ||
    cloudLocked(owner.value)
  ) {
    return;
  }
  return memoryForDay(store, props.today, lastPeriod.value);
});
watch(
  [item, visible],
  ([current, shown]) => {
    if (shown && current?.period) {
      markPeriod(props.today);
    }
  },
  { immediate: true },
);
watch(
  [owner, () => item.value?.key, () => props.today],
  () => {
    open.value = false;
  },
  { flush: 'sync' },
);
function visibility() {
  visible.value = !document.hidden;
  open.value = false;
}
onMounted(() => document.addEventListener('visibilitychange', visibility));
onBeforeUnmount(() => document.removeEventListener('visibilitychange', visibility));
</script>
<template>
  <aside v-if="item && visible" ref="box" aria-label="Из дневника" class="diary-memory" :class="{ expanded: open }">
    <button type="button" class="memory-toggle" :aria-expanded="open" @click="toggle">
      <UiIcon name="note" />
      <span class="memory-caption">
        <strong>{{ item.period ? 'Воспоминания' : 'Воспоминание' }}</strong>
        <span
          >{{ item.label }} · <time :datetime="item.date">{{ item.when }}</time></span
        >
      </span>
      <span class="memory-chevron" aria-hidden="true"></span>
    </button>
    <div v-if="open" class="memory-page">
      <p>{{ item.title.length > 200 ? item.title.slice(0, 200) + '…' : item.title }}</p>
      <div>
        <RouterLink :to="item.to">{{ item.action }}</RouterLink>
        <details>
          <summary aria-label="Действия с воспоминанием">•••</summary>
          <button type="button" @click="save(today)">Скрыть сегодня</button>
        </details>
      </div>
    </div>
  </aside>
  <p v-if="failed" role="alert">Изменение действует до закрытия страницы.</p>
</template>
<style scoped>
.diary-memory {
  margin: 0 var(--margin) 18px;
  color: var(--desk-ink);
  background: linear-gradient(100deg, color-mix(in srgb, var(--desk-gilt) 13%, var(--desk-sheet)), var(--desk-sheet));
  border-inline-start: 3px solid var(--desk-gilt);
  scroll-margin-block-end: calc(100px + var(--safe-bottom));
}
.memory-toggle {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 14px;
  text-align: left;
  padding: 12px 18px;
  color: inherit;
  font-size: 20px;
}
.memory-caption {
  display: flex;
  align-items: baseline;
  gap: 3px 14px;
  flex-wrap: wrap;
  font-size: 14px;
  color: var(--muted);
}
strong {
  font: 400 19px/1.3 var(--desk-type);
  color: var(--desk-ink);
}
.memory-chevron {
  width: 9px;
  height: 9px;
  margin-inline-start: auto;
  flex-shrink: 0;
  border: solid currentColor;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.expanded .memory-chevron {
  transform: rotate(225deg);
}
.memory-page {
  padding: 0 18px 8px;
}
.memory-page p {
  margin: 0;
  padding: 8px 0;
  white-space: pre-line;
  font: 400 18px/1.5 var(--desk-type);
  overflow-wrap: anywhere;
}
.memory-page div {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
  align-items: start;
}
button,
a,
summary {
  cursor: pointer;
  background: transparent;
  border: 0;
  transition: var(--control-transition);
}
.memory-page :is(button, a, summary) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  min-width: 44px;
  color: var(--desk-leaf);
  padding: 0 8px;
  font-size: 14px;
  text-decoration: none;
  list-style: none;
  border-radius: 6px;
}
summary::-webkit-details-marker {
  display: none;
}
:is(button, a, summary):is(:hover, :active, :focus-visible) {
  background: var(--desk-wash);
}
</style>
