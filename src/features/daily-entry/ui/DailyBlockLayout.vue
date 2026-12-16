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
const summary = computed(() => extra.value.map((block) => block.label).join(' · '));
</script>

<template>
  <div v-if="main.length > 1" class="checkin-group-heading"><span>Основные разделы</span></div>
  <slot v-for="block in main" :key="block.id" :name="block.id" />
  <slot name="goal" />
  <details v-if="summary" data-disclosure class="daily-additional-blocks">
    <summary>
      <span>Дополнительные разделы</span><small>{{ summary }}</small>
    </summary>
    <div class="daily-additional-blocks__grid">
      <slot v-for="block in extra" :key="block.id" :name="block.id" />
    </div>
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
  font-weight: 750;
}
.daily-additional-blocks > summary small {
  display: block;
  margin-top: 4px;
  color: var(--muted);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.5;
}
.daily-additional-blocks__grid {
  display: grid;
  gap: 16px;
  padding-top: 4px;
}
@media (min-width: 980px) {
  .daily-additional-blocks__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .daily-additional-blocks__grid > :deep(.form-card--wide) {
    grid-column: 1 / -1;
  }
}
</style>
