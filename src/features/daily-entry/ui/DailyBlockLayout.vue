<script setup lang="ts">
import { useAuthStore } from '@/stores/auth';
import { computed } from 'vue';
import { dailyBlockOptions, type DailyBlockId } from '@/types';
import { useDailyLayout } from '../dailyLayout';

const auth = useAuthStore();
const props = defineProps<{ active: DailyBlockId[]; revealSleep?: boolean }>();
const { primary } = useDailyLayout(() => auth.session?.user.id ?? 'local');
const visible = computed(() =>
  dailyBlockOptions.filter((block) => props.active.includes(block.id) || (props.revealSleep && block.id === 'sleep')),
);
const primaryBlock = (block: DailyBlockId) => primary.value.includes(block) || (props.revealSleep && block === 'sleep');
const main = computed(() => visible.value.filter((block) => primaryBlock(block.id)));
const extra = computed(() => visible.value.filter((block) => !primaryBlock(block.id)));
</script>

<template>
  <div v-if="main.length > 1" class="checkin-group-heading"><span>Основные разделы</span></div>
  <slot v-for="block in main" :key="block.id" :name="block.id" />
  <slot name="goal" />
  <details v-for="block in extra" :key="block.id" data-disclosure class="daily-additional-blocks" :data-block="block.id">
    <summary>{{ block.label }}</summary>
    <slot :name="block.id" />
  </details>
</template>

<style scoped>
.daily-additional-blocks {
  grid-column: 1 / -1;
  min-width: 0;
  border-top: 1px solid var(--line);
}
.daily-additional-blocks > summary {
  min-height: 54px;
  padding: 14px 4px;
  color: var(--navy);
  cursor: pointer;
  font: 400 21px/1.35 var(--desk-type);
  list-style: none;
  padding-inline: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.daily-additional-blocks > summary::after {
  content: '+';
  color: var(--desk-leaf);
}
.daily-additional-blocks[open] > summary::after {
  content: '−';
}
.daily-additional-blocks :deep(h2) {
  position: absolute;
  clip-path: inset(50%);
  width: 1px;
  height: 1px;
  overflow: hidden;
}
</style>
