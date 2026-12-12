<script setup lang="ts">
import SectionHeading from '@/shared/ui/layout/SectionHeading.vue';
import DataNote from '@/shared/ui/content/DataNote.vue';
import type { EChartsCoreOption } from 'echarts/core';
import PeriodDetails from '@/features/reviews/ui/PeriodDetails.vue';
import MetricSwitcher from '@/features/reviews/ui/MetricSwitcher.vue';
import ReviewNotice from '@/features/reviews/ui/ReviewNotice.vue';
import EChartPanel from '@/shared/ui/charts/EChartPanel.vue';

defineProps<{
  options: Array<{ id: string; label: string; samples: number }>;
  modelValue: string;
  selectedLabel?: string;
  selectedSamples?: number;
  chartOption: EChartsCoreOption;
  description: string;
}>();
defineEmits<{ 'update:modelValue': [value: string] }>();
const open = defineModel<boolean>('open');

function syncOpen(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open;
}
</script>

<template>
  <PeriodDetails
    v-slot="{ expanded }"
    class="trends-metric-details"
    :title="options.length ? 'График · ' + options.map((option) => option.label).join(', ') : 'Когда появится график по месяцам?'"
    :open="open"
    @toggle="syncOpen"
  >
    <section v-if="options.length" class="trend-metric-card">
      <SectionHeading>
        <h2>{{ selectedLabel }} по месяцам</h2>
        <small>Измерений за период: {{ selectedSamples }}</small>
      </SectionHeading>
      <MetricSwitcher
        :model-value="modelValue"
        class="trend-metric-switcher"
        :options="options"
        label="Показатель графика"
        @update:model-value="$emit('update:modelValue', $event)"
      />
      <EChartPanel
        v-if="expanded"
        :option="chartOption"
        :height="300"
        :aria-label="`Динамика: ${selectedLabel}`"
        :description="description"
      />
      <DataNote class="trend-chart-description">
        Показаны средние значения за каждый месяц и важные события. Изменения на графике не обязательно связаны с этими событиями. Текущий
        месяц ещё может быть неполным.
      </DataNote>
    </section>
    <ReviewNotice v-else class="trends-chart-guide">
      <strong>Для графика пока мало записей</strong>
      <p>Нужны записи хотя бы за два месяца: всего 6 со сном, 6 с энергией или 3 измерения веса.</p>
    </ReviewNotice>
  </PeriodDetails>
</template>

<style scoped>
.trend-metric-card {
  padding-bottom: 16px;
}
.trend-metric-card > .section-heading {
  flex-wrap: wrap;
  gap: 8px;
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
