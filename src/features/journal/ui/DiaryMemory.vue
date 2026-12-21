<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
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
    <button
      type="button"
      class="memory-toggle"
      :aria-label="(open ? 'Свернуть' : 'Перечитать') + ' · ' + item.label + ' · ' + item.when"
      :aria-expanded="open"
      @click="toggle"
    >
      <span>{{ item.label }}</span>
      <time :datetime="item.date">{{ item.when }}</time>
    </button>
    <div v-if="open" class="memory-page">
      <p>{{ item.title.length > 200 ? item.title.slice(0, 200) + '…' : item.title }}</p>
      <div>
        <RouterLink :to="item.to">{{ item.action }}</RouterLink>
        <button type="button" @click="save(today)">Скрыть сегодня</button>
        <button type="button" @click="save('off')">Отключить воспоминания</button>
      </div>
    </div>
  </aside>
  <p v-if="failed" role="alert">Изменение действует до закрытия страницы.</p>
</template>
<style scoped>
.diary-memory {
  scroll-margin-block-end: calc(100px + var(--safe-bottom));
  color: var(--desk-ink);
}
.diary-memory:not(.expanded) {
  position: absolute;
  top: 0;
  right: 9%;
  z-index: 1;
}
.memory-toggle {
  position: absolute;
  top: 0;
  right: 9%;
  z-index: 1;
  display: grid;
  justify-items: center;
  gap: 3px;
  padding: 10px 10px 24px;
  border: 0;
  cursor: pointer;
  background: var(--desk-bookmark);
  color: var(--desk-bookmark-text);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 84%, 0 100%);
  font: 400 17px/1.2 var(--desk-type);
  white-space: nowrap;
}
.diary-memory:not(.expanded) .memory-toggle {
  position: static;
}
.memory-toggle:is(:hover, :focus-visible, [aria-expanded='true']) {
  background: var(--desk-bookmark-active);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.memory-toggle:focus-visible {
  outline: 2px solid var(--desk-bookmark-text);
  outline-offset: -4px;
}
time {
  font: 600 12px/1.4 system-ui;
}
@media (max-width: 720px) {
  .diary-memory:not(.expanded),
  .memory-toggle {
    right: auto;
    left: 5%;
  }
  .memory-toggle {
    font-size: 15px;
    padding: 8px 7px 21px;
  }
}
.memory-page {
  border-top: 1px solid var(--desk-rule);
  padding-top: 12px;
}
.memory-page div {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 14px;
  padding-block: 6px;
}
.memory-page button,
.memory-page a {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  font-size: 14px;
  padding: 0;
  background: transparent;
  color: var(--desk-leaf);
  border: 0;
  cursor: pointer;
}
.memory-page button:is(:hover, :focus-visible) {
  text-decoration: underline;
}
.memory-page p {
  margin: 0;
  white-space: pre-line;
  font-size: 17px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.memory-page button:last-child {
  color: var(--muted);
}
</style>
