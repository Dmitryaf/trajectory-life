<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { formatDate } from '@/services/dates';
import type { LifeEventRecord } from '@/types';

import DataNote from '@/shared/ui/content/DataNote.vue';
import type { EChartsCoreOption } from 'echarts/core';
import PeriodDetails from '@/features/reviews/ui/PeriodDetails.vue';
import MetricSwitcher from '@/features/reviews/ui/MetricSwitcher.vue';
import ReviewNotice from '@/features/reviews/ui/ReviewNotice.vue';
import EChartPanel from '@/shared/ui/charts/EChartPanel.vue';

const props = defineProps<{
  topics: Array<{ id: string; label: string }>;
  months: Array<{ key: string; label: string }>;
  selection: {
    priorities: Array<{ id: string; date: string; when: string; text: string }>;
    previous: string;
    label: string;
    caption: string;
    excerpt?: { date: string; text?: string; to: string };
    event?: LifeEventRecord;
  };

  options: Array<{ id: string; label: string; samples: number }>;
  modelValue: string;
  selectedLabel?: string;
  selectedSamples?: number;
  chartOption: EChartsCoreOption;
  description: string;
}>();
const topic = defineModel<string>('topic', { required: true });
const selectedMonth = defineModel<string>('selectedMonth', { required: true });
const index = computed(() => props.months.findIndex((m) => m.key === selectedMonth.value));
function choose(i: number) {
  const month = props.months[i];
  if (month) {
    selectedMonth.value = month.key;
  }
}
defineEmits<{ read: [event: MouseEvent]; compare: [LifeEventRecord]; 'update:modelValue': [value: string] }>();
const open = defineModel<boolean>('open');

function syncOpen(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open;
}
</script>

<template>
  <PeriodDetails
    v-slot="{ expanded }"
    class="trends-metric-details"
    :title="options.length ? selectedLabel + ' по месяцам' : 'Когда появится график по месяцам?'"
    :open="!!options.length && open"
    @toggle="syncOpen"
  >
    <section v-if="options.length" class="trend-metric-card">
      <div class="plot">
        <MetricSwitcher
          :model-value="modelValue"
          class="trend-metric-switcher"
          :options="options"
          label="Показатель графика"
          @update:model-value="$emit('update:modelValue', $event)"
        />
        <select v-if="modelValue === 'topic'" v-model="topic" class="topic-choice" aria-label="Тема записей">
          <option v-for="t in topics" :key="t.id" :value="t.id">{{ t.label }}</option>
        </select>
        <EChartPanel
          v-if="expanded"
          :option="chartOption"
          :height="222"
          :aria-label="`Динамика: ${selectedLabel}`"
          :description="description"
          @point="choose"
        />
        <DataNote class="trend-chart-description">
          {{ modelValue === 'topic' ? 'Каждый день с этой темой учитывается один раз.' : 'На графике — средние значения за месяц.' }}
          <span v-if="modelValue !== 'topic'">Измерений за период — {{ selectedSamples }}.</span> Звёздочкой отмечен текущий месяц.
        </DataNote>
      </div>
      <div class="extract">
        <div class="month-picker">
          <button type="button" aria-label="Предыдущий месяц" :disabled="index <= 0" @click="choose(index - 1)">‹</button>
          <select v-model="selectedMonth" aria-label="Месяц наблюдений">
            <option v-for="m in months" :key="m.key" :value="m.key">{{ m.label }}</option>
          </select>
          <button type="button" aria-label="Следующий месяц" :disabled="index >= months.length - 1" @click="choose(index + 1)">›</button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <strong>{{ selection.label }}</strong
          ><small>{{ selection.caption }}</small>
          <div v-if="selection.previous" class="previous-month">{{ selection.previous }}</div>
          <RouterLink
            v-if="selection.excerpt?.text"
            class="excerpt-link"
            :to="selection.excerpt.to"
            data-observation="excerpt"
            @click.exact="$emit('read', $event)"
          >
            <time>{{ formatDate(selection.excerpt.date, { day: 'numeric', month: 'long' }) }}</time
            >{{ selection.excerpt.text }}
          </RouterLink>
        </div>
        <template v-if="selection.event"
          ><p>
            <time>{{ formatDate(selection.event.date, { day: 'numeric', month: 'long' }) }} · Событие</time>{{ selection.event.title }}
          </p>
          <button type="button" class="compare" @click="$emit('compare', selection.event)">До и после события</button></template
        >
        <details v-if="selection.priorities.length" :key="selectedMonth" class="observation-priorities">
          <summary>Что было важно в этом месяце</summary>
          <RouterLink
            v-for="item in selection.priorities"
            :key="item.id"
            :to="{ path: '/course', query: { version: item.id, date: item.date } }"
            :data-observation="'course:' + item.id"
            @click.exact="$emit('read', $event)"
          >
            <small>{{ item.when }}</small
            ><span>{{ item.text || 'Открыть ориентиры' }}</span>
          </RouterLink>
        </details>
        <RouterLink :to="{ path: '/trends', query: { month: selectedMonth } }">Читать месяц в «Моей истории» →</RouterLink>
      </div>
    </section>
    <ReviewNotice v-else class="trends-chart-guide">
      <strong>Для графика пока мало записей</strong>
      <p>Нужны записи хотя бы за два месяца: всего 6 со сном, 6 с энергией или 3 измерения веса.</p>
    </ReviewNotice>
  </PeriodDetails>
</template>

<style scoped>
.topic-choice {
  margin-bottom: 12px;
  width: 100%;
}
.trend-metric-card {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  margin-bottom: 16px;
  align-items: start;
}
.plot {
  min-width: 0;
  padding: 12px 20px 12px 0;
}
.extract {
  min-width: 0;
  display: grid;
  gap: 8px;
  border-left: 1px solid var(--desk-rule);
  background: var(--desk-wash);
  padding: 16px 20px;
  color: var(--desk-ink);
  overflow-wrap: anywhere;
}
.previous-month {
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--muted);
  padding-block: 6px;
}
.observation-priorities summary,
.observation-priorities a {
  padding-block: 12px;
  cursor: pointer;
  color: var(--desk-leaf);
}
.observation-priorities a {
  display: grid;
  gap: 4px;
  min-height: 44px;
  text-decoration: none;
  border-top: 1px solid var(--desk-rule);
}
.observation-priorities span {
  font: 400 1.05rem/1.45 var(--desk-type);
  color: var(--desk-ink);
}
.observation-priorities a:hover span {
  text-decoration: underline;
}
.extract strong {
  font: 600 1.65rem var(--desk-type, Georgia, serif);
  display: block;
}
.extract small,
.extract time {
  display: block;
  color: var(--desk-leaf);
  font: 600 0.85rem/1.5 system-ui;
}
.excerpt-link {
  color: inherit;
  text-decoration: none;
}
.excerpt-link time {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.extract p,
.excerpt-link {
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font: 1.04rem/1.55 var(--desk-type, Georgia, serif);
  margin: 8px 0 0;
}
.month-picker {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  gap: 4px;
  align-items: center;
}
select {
  max-width: 100%;
  min-width: 0;
  min-height: 44px;
}
.extract button,
.extract > a {
  display: flex;
  align-items: center;
  min-height: 44px;
  color: var(--desk-leaf);
  background: transparent;
  font-weight: 700;
  border: none;
  padding: 0;
}
.month-picker button {
  font-size: 24px;
  justify-content: center;
}
.extract button:hover,
.extract a:hover {
  text-decoration: underline;
}
.month-picker button:disabled {
  opacity: 0.4;
}
@media (max-width: 850px) {
  .trend-metric-card {
    grid-template-columns: minmax(0, 1fr);
  }
  .plot {
    padding-right: 0;
  }
  .extract {
    border-left: 0;
    border-top: 1px solid var(--desk-rule);
    padding: 14px 4px;
  }
}
@media (max-width: 600px) {
  .trend-metric-switcher {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px;
  }
  .trend-metric-switcher :deep(button) {
    padding-inline: 3px;
  }
}
.trend-metric-switcher {
  margin-bottom: 14px;
}
.trend-metric-switcher :deep(button) {
  min-height: 44px;
  font-size: 14px;
}
.data-note {
  margin: 10px 0 0;
  color: var(--data-note-text);
  font-size: 14px;
  line-height: 1.5;
}
</style>
