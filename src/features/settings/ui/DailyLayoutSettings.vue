<script setup lang="ts">
import { useAuthStore } from '@/stores/auth';
import type { DailyBlockId } from '@/types';

const props = defineProps<{
  primary: DailyBlockId[];
  toggle: (id: DailyBlockId) => void;
  id: DailyBlockId;
  label: string;
  active: boolean;
  saving: boolean;
  change: (id: DailyBlockId) => Promise<boolean>;
}>();
const auth = useAuthStore();
const owner = () => auth.session?.user.id ?? 'local';

function mode() {
  if (!props.active) {
    return 'hide';
  }
  return props.primary.includes(props.id) ? 'show' : 'fold';
}
async function select(input: HTMLSelectElement) {
  const previousOwner = owner();
  const next = input.value;
  const was = mode();
  input.value = was;
  if ((next !== 'hide') !== props.active && !(await props.change(props.id))) {
    return;
  }
  if (owner() === previousOwner && next !== 'hide' && props.primary.includes(props.id) !== (next === 'show')) {
    props.toggle(props.id);
  }
}
</script>
<template>
  <select
    :value="mode()"
    :aria-label="'На странице «Сегодня» · ' + label"
    :disabled="saving"
    @change="select($event.target as HTMLSelectElement)"
  >
    <option value="show">Развернуть</option>
    <option value="fold">Свернуть</option>
    <option value="hide">Скрыть</option>
  </select>
</template>
<style scoped>
select {
  width: auto;
  min-height: 44px;
  padding: 8px 12px;
  cursor: pointer;
}
</style>
