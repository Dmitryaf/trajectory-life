<script setup lang="ts">
import { computed, ref, nextTick, onMounted } from 'vue';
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
        <div v-for="[label, text] in fields" :key="label">
          <strong v-if="label">{{ label }}</strong>
          <p>{{ text }}</p>
        </div>
      </template>
      <ActionButton v-if="!archived" type="button" variant="secondary" @click="edit">Редактировать обзор</ActionButton>
    </section>
    <slot v-else />
  </SurfaceCard>
</template>
<style scoped>
.reading {
  display: grid;
  justify-items: start;
  min-width: 0;
  padding: clamp(16px, 3vw, 28px);
  gap: 16px;
  overflow-wrap: anywhere;
}
.reading > div {
  min-width: 0;
  width: 100%;
}
.reading > div + div {
  border-top: 1px solid var(--desk-rule);
  padding-top: 14px;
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
.review-card[id] {
  padding: 0;
  background: transparent;
  box-shadow: none;
  border: 0;
  margin: 0;
}
</style>
