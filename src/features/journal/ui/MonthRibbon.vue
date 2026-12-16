<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { addMonths, formatDate, todayKey } from '@/services/dates';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';

const props = defineProps<{ month: string; recorded: Set<string> }>();
const router = useRouter();
const today = todayKey().slice(0, 7);
const year = computed(() => props.month.slice(0, 4));
const years = computed(() =>
  [...new Set([year.value, today.slice(0, 4), ...Array.from(props.recorded, (m) => m.slice(0, 4))])].sort().reverse(),
);
const previous = computed(() => addMonths(props.month + '-01', -1).slice(0, 7));
const next = computed(() => addMonths(props.month + '-01', 1).slice(0, 7));
const months = computed(() =>
  Array.from({ length: 12 }, (_, i) => {
    const key = year.value + '-' + String(i + 1).padStart(2, '0');
    const title = formatDate(key + '-01', { month: 'long' });
    return { key, title, short: title.slice(0, 3), recorded: props.recorded.has(key) };
  }),
);
const strip = ref<HTMLElement>();
async function turn(value: string, focus = false) {
  if (value > today || value < '1000-01') {
    return;
  }
  await router.replace({ path: '/trends', query: { month: value } });
  if (focus) {
    strip.value?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
  }
}
function changeYear(event: Event) {
  const value = (event.target as HTMLSelectElement).value + props.month.slice(4);
  void turn(value > today ? today : value);
}
</script>

<template>
  <div class="month-ribbon">
    <div class="steppers">
      <button type="button" aria-label="Предыдущий месяц" :disabled="previous < '1000-01'" @click="turn(previous)">
        <UiIcon name="arrow-left" />
      </button>
      <select aria-label="Год записей" :value="year" @change="changeYear">
        <option v-for="item in years" :key="item" :value="item">{{ item }}</option>
      </select>
      <button type="button" aria-label="Следующий месяц" :disabled="next > today" @click="turn(next)"><UiIcon name="arrow-right" /></button>
    </div>
    <div ref="strip" class="months" role="group" aria-label="Месяцы года">
      <button
        v-for="item in months"
        :key="item.key"
        type="button"
        :disabled="item.key > today"
        :aria-pressed="month === item.key"
        :aria-label="item.title + (item.recorded ? ', есть записи' : '')"
        :class="{ written: item.recorded }"
        @keydown.left.prevent="turn(previous, true)"
        @keydown.right.prevent="turn(next, true)"
        @click="turn(item.key)"
      >
        {{ item.short }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.month-ribbon {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 20px;
  padding: 8px clamp(8px, 2vw, 24px);
  border-block: 1px solid var(--desk-rule);
  background: var(--desk-wash);
}
.steppers {
  display: flex;
  align-items: center;
  gap: 4px;
  justify-content: space-between;
}
.months {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  flex: 1 1 556px;
}
button,
select {
  min-height: 44px;
  background: transparent;
  color: var(--desk-ink);
  border: 0;
  cursor: pointer;
  padding: 0;
  font-size: 14px;
}
select {
  font: 400 21px var(--desk-type);
  padding: 0 6px;
}
.steppers button {
  display: grid;
  place-items: center;
  min-width: 44px;
}
button {
  position: relative;
  border-radius: 4px;
}
button:disabled {
  opacity: 0.48;
  cursor: default;
}
button:enabled:hover {
  background: var(--desk-rule);
}
button[aria-pressed='true'],
button[aria-pressed='true']:hover {
  background: var(--desk-ink);
  color: var(--desk-sheet);
  font-weight: 650;
}
.written:after {
  content: '';
  position: absolute;
  bottom: 4px;
  left: calc(50% - 2px);
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
}
@media (max-width: 860px) {
  .steppers {
    width: 100%;
  }
  .months {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
</style>
