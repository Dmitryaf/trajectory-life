<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { cloudLocked } from '@/services/cloudProtection';
import { memoryForDay, useMemoryPreference } from '../memory';
import { journalItemDate } from '../journalFeed';

const props = defineProps<{ today: string }>();
const store = useAppStore();
const auth = useAuthStore();
const owner = computed(() => auth.session?.user.id ?? (auth.requiresAuth ? '' : 'local'));
const { enabled, preference, save, failed } = useMemoryPreference(() => owner.value);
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
  return memoryForDay(store, props.today);
});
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
  <aside v-if="item && visible" ref="box" aria-label="Из дневника" class="diary-memory">
    <button type="button" class="memory-toggle" :aria-expanded="open" @click="toggle">
      <span>Из дневника</span>
      <time :datetime="item.date">{{ journalItemDate(item) }}</time>
      <span>{{ open ? 'Свернуть' : 'Перечитать' }}</span>
    </button>
    <div v-if="open" class="memory-page">
      <p>{{ item.title.length > 200 ? item.title.slice(0, 200) + '…' : item.title }}</p>
      <div>
        <RouterLink :to="item.to">Открыть запись</RouterLink>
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
  grid-column: 1/-1;
  border-block: 1px solid var(--desk-rule);
  padding: 0 clamp(12px, 3vw, 24px);
  color: var(--navy);
  background: var(--desk-wash);
}
.memory-toggle,
.memory-page div {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 14px;
}
.memory-toggle {
  width: 100%;
  min-height: 56px;
  padding-block: 8px;
  text-align: left;
}
.memory-toggle span:first-child {
  font-weight: 650;
}
time {
  color: var(--muted);
  margin-right: auto;
}
button,
a {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  font-size: 14px;
  padding: 0;
  background: transparent;
  color: var(--brand-strong);
  border: 0;
  cursor: pointer;
}
.memory-page p {
  margin: 0;
  white-space: pre-line;
  font-size: 17px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.memory-page div {
  padding-block: 6px;
}
.memory-page button:last-child {
  color: var(--muted);
}
</style>
