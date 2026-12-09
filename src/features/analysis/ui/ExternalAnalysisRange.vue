<script setup lang="ts">
import AnalysisExport from './AnalysisExport.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import FormRow from '@/shared/ui/forms/FormRow.vue';
import { ref, watch } from 'vue';
import { useExternalAnalysis } from '../useExternalAnalysis';

const props = defineProps<{ open?: boolean }>();
const expanded = ref(Boolean(props.open));
watch(
  () => props.open,
  (open) => {
    if (open) {
      expanded.value = true;
    }
  },
);
const { end, maxDate, payload, period, rangeError, start } = useExternalAnalysis();
</script>

<template>
  <details
    id="analysis-settings"
    class="analysis-range"
    :open="expanded"
    @toggle="expanded = ($event.currentTarget as HTMLDetailsElement).open"
  >
    <summary>Экспорт для разбора за другие даты</summary>
    <div v-if="expanded" class="analysis-range__content">
      <div class="analysis-period">
        <FormFieldLabel for="analysis-period">Период анализа</FormFieldLabel>
        <select id="analysis-period" v-model="period">
          <option value="custom">Выбрать даты</option>
          <option value="week">Текущая неделя</option>
          <option value="month">Текущий месяц</option>
        </select>
      </div>
      <FormRow v-if="period === 'custom'" class="analysis-dates">
        <div>
          <FormFieldLabel for="analysis-start">Начало периода</FormFieldLabel>
          <DateInput id="analysis-start" v-model="start" :max="end || maxDate" aria-label="Начало периода анализа" />
        </div>
        <div>
          <FormFieldLabel for="analysis-end">Конец периода</FormFieldLabel>
          <DateInput id="analysis-end" v-model="end" :min="start || undefined" :max="maxDate" aria-label="Конец периода анализа" />
        </div>
      </FormRow>
      <p v-if="rangeError" role="status">{{ rangeError }}</p>
      <AnalysisExport class="analysis-settings-export" :payload="payload" />
    </div>
  </details>
</template>

<style scoped>
.analysis-range {
  margin-bottom: 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
}
.analysis-range summary {
  padding: 14px 16px;
  color: var(--navy);
  cursor: pointer;
  font-weight: 720;
}
.analysis-range__content {
  padding: 0 16px 16px;
}
.analysis-period {
  display: grid;
  max-width: 20rem;
}
.analysis-period select {
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--surface);
  color: var(--text);
}
.analysis-dates,
.analysis-settings-export {
  margin-top: 16px;
}
</style>
