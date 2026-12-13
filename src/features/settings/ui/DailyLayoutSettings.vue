<script setup lang="ts">
import { useAuthStore } from '@/stores/auth';
import { computed } from 'vue';
import { dailyBlockOptions, type DailyBlockId } from '@/types';
import { useDailyLayout } from '@/features/daily-entry/dailyLayout';

const auth = useAuthStore();
const props = defineProps<{ active: DailyBlockId[] }>();
const options = computed(() => dailyBlockOptions.filter((block) => props.active.includes(block.id)));
const { primary, toggle } = useDailyLayout(() => auth.session?.user.id ?? 'local');
</script>

<template>
  <details v-if="options.length" data-disclosure class="layout-settings">
    <summary>Показывать сразу</summary>
    <p>Выберите основные разделы на этом устройстве. Остальные будут в «Дополнительных разделах».</p>
    <label v-for="block in options" :key="block.id">
      <input type="checkbox" :checked="primary.includes(block.id)" @change="toggle(block.id)" />
      {{ block.label }}
    </label>
  </details>
</template>

<style scoped>
.layout-settings {
  border-top: 1px solid var(--line);
  padding-block: 4px;
}
.layout-settings summary {
  padding-block: 12px;
  color: var(--brand-strong);
  font-weight: 700;
  cursor: pointer;
}
.layout-settings p {
  color: var(--muted);
  font-size: 0.875rem;
  margin: 0 0 8px;
  max-width: 62ch;
}
.layout-settings label {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  cursor: pointer;
}
.layout-settings input {
  width: 18px;
  height: 18px;
  accent-color: var(--accent-dark);
}
</style>
