<script setup lang="ts">
import AnalysisExport from './AnalysisExport.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import FormRow from '@/shared/ui/forms/FormRow.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import { ref, watch } from 'vue';
import { useExternalAnalysis } from '../useExternalAnalysis';

const props = defineProps<{ rangeMonths: number; open?: boolean; dates?: { from: string; to: string } }>();
const expanded = ref(false);
const { end, maxDate, payload, period, rangeError, start } = useExternalAnalysis(() => props.rangeMonths);
if (props.dates) {
  period.value = 'custom';
  start.value = props.dates.from;
  end.value = props.dates.to > maxDate ? maxDate : props.dates.to;
}
watch(
  () => props.open,
  (open) => {
    if (open) {
      period.value = 'custom';
      expanded.value = true;
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="analysis-tools">
    <div class="analysis-tools__bar">
      <slot />
      <ActionButton
        id="analysis-toggle"
        class="analysis-tools__toggle"
        variant="secondary"
        aria-controls="analysis-settings"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        <UiIcon name="download" /> Записи для чата с нейросетью
      </ActionButton>
    </div>
    <section v-show="expanded" id="analysis-settings" class="analysis-range" aria-labelledby="analysis-toggle">
      <template v-if="expanded">
        <div class="analysis-period">
          <FormFieldLabel for="analysis-period">Период анализа</FormFieldLabel>
          <select id="analysis-period" v-model="period">
            <option value="current">Период наблюдений ({{ rangeMonths }} мес.)</option>
            <option value="week">Текущая неделя</option>
            <option value="month">Текущий месяц</option>
            <option value="custom">Свои даты</option>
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
      </template>
    </section>
  </div>
</template>

<style scoped>
.analysis-tools {
  margin-top: 12px;
  margin-bottom: 22px;
}
.analysis-tools__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
}
.analysis-tools__toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.analysis-range {
  margin-top: 12px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface);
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
@media (max-width: 720px) {
  .analysis-tools {
    margin-bottom: 16px;
  }
  .analysis-tools__toggle {
    width: 100%;
  }
}
</style>
