<script setup lang="ts">
import { computed, ref, nextTick, onMounted } from 'vue';
import CourseReview from '@/features/course/ui/CourseReview.vue';
import { endOfMonth, endOfWeek } from '@/services/dates';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import type { WeeklyReview, MonthlyReview } from '@/types';

const props = defineProps<{
  archived?: boolean;
  compact?: boolean;
  period: 'week' | 'month';
  saved?: WeeklyReview | MonthlyReview;
  dirty: boolean;
}>();
const prefix = '#' + props.period + '-';
const target = window.location.hash.slice(1);
const fieldLink =
  target.startsWith(prefix.slice(1)) &&
  /^(impression|decision|plan|outcome|context|support|obstacle|result-\d+|highlight-\d+|focus|mainPattern|courseChange)$/.test(
    target.slice(prefix.length - 1),
  );
const reading = ref<HTMLElement>();
onMounted(() => {
  if (props.archived && (fieldLink || window.location.hash === prefix + 'review')) {
    requestAnimationFrame(() => reading.value?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  }
});
const editing = ref(!props.saved || fieldLink);
const savedPeriod = computed(() => {
  const saved = props.saved;
  if (!saved) {
    return null;
  }
  return 'weekStart' in saved
    ? { start: saved.weekStart, end: saved.coveredThrough || endOfWeek(saved.weekStart) }
    : { start: saved.monthStart, end: endOfMonth(saved.monthStart) };
});
const fields = computed(() => {
  const r = props.saved;
  if (!r) {
    return [];
  }
  const rows = [['', r.impression]];
  if ('nextLever' in r) {
    rows.push(
      ['Итоги', r.results.filter(Boolean).join('\n')],
      ['Запомнилось', r.highlights.filter(Boolean).join('\n')],
      ['На следующую неделю', r.nextLever],
      ['Как вышло с прошлым решением', r.previousPlanOutcome],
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
  <SurfaceCard :id="period + '-review'" kind="review" tabindex="-1">
    <section
      v-if="saved && (archived || (!editing && !dirty))"
      :id="archived && fieldLink ? target : undefined"
      ref="reading"
      class="reading"
    >
      <h2 v-if="!compact">{{ period === 'week' ? 'Мой обзор недели' : 'Мой обзор месяца' }}</h2>
      <template v-if="!compact && fields.length">
        <div>
          <strong v-if="fields[0][0]">{{ fields[0][0] }}</strong>
          <p>{{ fields[0][1] }}</p>
        </div>
        <details v-if="fields.length > 1" :open="archived && fieldLink" data-disclosure>
          <summary>Остальные записи обзора</summary>
          <div v-for="[label, text] in fields.slice(1)" :key="label">
            <strong>{{ label }}</strong>
            <p>{{ text }}</p>
          </div>
        </details>
      </template>
      <CourseReview v-if="savedPeriod && !compact" v-bind="savedPeriod" reading />
      <ActionButton v-if="!archived" type="button" variant="secondary" @click="edit">Редактировать обзор</ActionButton>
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
.reading details {
  width: 100%;
  min-width: 0;
}
.reading summary {
  cursor: pointer;
  color: var(--desk-leaf);
  padding: 12px 0;
  border-top: 1px solid var(--desk-rule);
}
.reading details div + div {
  margin-top: 12px;
}
.reading strong {
  font-size: 0.875rem;
  color: var(--desk-leaf);
}
</style>
