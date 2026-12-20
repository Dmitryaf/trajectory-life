<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { addDays, formatDate } from '@/services/dates';

const props = defineProps<{ today: string; selected: string; recorded: string[] }>();
defineEmits<{ select: [date: string] }>();
const heading = ref<HTMLElement>();
const end = ref(props.today);
watch(
  () => [props.selected, props.today],
  () => {
    if (props.selected >= addDays(props.today, -20)) {
      end.value = props.today;
    } else if (props.selected < addDays(end.value, -20) || props.selected > end.value) {
      end.value = props.selected;
    }
  },
  { immediate: true },
);
const days = computed(() => Array.from({ length: 21 }, (_, i) => addDays(end.value, i - 20)));
const range = computed(() => formatDate(days.value[0]!) + ' — ' + formatDate(days.value[20]!));
onMounted(() => heading.value?.focus({ preventScroll: true }));
</script>

<template>
  <section class="recent-days" aria-labelledby="recent-title">
    <div class="recent-head">
      <h2 id="recent-title" ref="heading" tabindex="-1">Что запомнилось?</h2>
      <RouterLink to="/today?first-use=day">К сегодняшнему дню</RouterLink>
    </div>
    <p>Начните с того, что помните. Заполнять каждый день не нужно.</p>
    <div class="recent-head">
      <span>{{ range }}</span>
      <button v-if="days[20] !== today" type="button" @click="$emit('select', today)">Последние дни</button>
      <button type="button" @click="$emit('select', addDays(days[0]!, -1))">Раньше</button>
    </div>
    <div class="days" role="group" aria-label="Выберите день">
      <small v-for="date in days.slice(0, 7)" :key="'label' + date" aria-hidden="true">{{ formatDate(date, { weekday: 'short' }) }}</small>
      <button
        v-for="date in days"
        :key="date"
        type="button"
        :aria-pressed="date === selected"
        :aria-label="
          formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
          (recorded.includes(date) ? ', есть запись' : '')
        "
        :class="{ recorded: recorded.includes(date) }"
        @click="$emit('select', date)"
      >
        {{ Number(date.slice(-2)) }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.recent-days {
  max-width: 40rem;
  margin: 0 auto 16px;
  padding: 14px clamp(8px, 3vw, 18px) 0;
  color: var(--navy);
}
.recent-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  column-gap: 12px;
  font-size: 14px;
}
h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 400;
}
button,
a {
  color: var(--brand-strong);
  min-height: 44px;
  background: transparent;
  padding: 0;
  border: 0;
  cursor: pointer;
}
.recent-head :is(a, button) {
  display: inline-flex;
  align-items: center;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;
}
small {
  color: var(--muted);
  padding-bottom: 4px;
}
.days button {
  position: relative;
  font-size: 16px;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
}
.days button:hover {
  background: var(--surface-soft);
}
.days button[aria-pressed='true'] {
  background: var(--brand-strong);
  color: var(--surface);
  font-weight: 700;
}
.recorded::after {
  content: '';
  position: absolute;
  bottom: 4px;
  left: calc(50% - 2px);
  width: 4px;
  height: 4px;
  background: currentColor;
  border-radius: 50%;
}
</style>
