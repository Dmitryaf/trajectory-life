<script setup lang="ts">
import { computed, ref, nextTick } from 'vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import type { WeeklyReview, MonthlyReview } from '@/types';

const props = defineProps<{ compact?: boolean; period: 'week' | 'month'; saved?: WeeklyReview | MonthlyReview; dirty: boolean }>();
const prefix = '#' + props.period + '-';
const editing = ref(
  !props.saved || (window.location.hash.startsWith(prefix) && !['review', 'journal'].includes(window.location.hash.slice(prefix.length))),
);
const fields = computed(() => {
  const r = props.saved;
  if (!r) {
    return [];
  }
  const rows = [['Впечатление', r.impression]];
  if ('nextLever' in r) {
    rows.push(
      ['На следующую неделю', r.nextLever],
      ['Как вышло с прошлым решением', r.previousPlanOutcome],
      ['Итоги', r.results.join('\n')],
      ['Запомнилось', r.highlights.join('\n')],
      ['Состояние', r.stateContext],
    );
  } else {
    rows.push(['Что заметили', r.mainPattern], ['Изменение направления', r.courseChange], ['Фокус следующего месяца', r.nextFocus]);
  }
  rows.push(['Что помогало', r.support], ['Что мешало', r.obstacle], ['План', r.ifThenPlan]);
  return rows.filter((row) => row[1]?.trim());
});
async function edit() {
  editing.value = true;
  await nextTick();
  document.getElementById(props.period + '-impression')?.focus();
}
</script>
<template>
  <SurfaceCard :id="period + '-review'" kind="review">
    <section v-if="saved && !editing && !dirty" class="reading">
      <h2 v-if="!compact">{{ period === 'week' ? 'Мой обзор недели' : 'Мой обзор месяца' }}</h2>
      <div v-for="[label, text] in compact ? [] : fields" :key="label">
        <strong v-if="label !== 'Впечатление'">{{ label }}</strong>
        <p>{{ text }}</p>
      </div>
      <ActionButton type="button" variant="secondary" @click="edit">Редактировать обзор</ActionButton>
    </section>
    <slot v-else />
  </SurfaceCard>
</template>
<style scoped>
.reading {
  display: grid;
  justify-items: start;
  gap: 14px;
  overflow-wrap: anywhere;
}
.reading p {
  white-space: pre-line;
  font: 1.09rem/1.6 var(--desk-type);
  margin: 0;
  max-width: 70ch;
}
.reading strong {
  font-size: 0.875rem;
  color: var(--desk-leaf);
}
</style>
