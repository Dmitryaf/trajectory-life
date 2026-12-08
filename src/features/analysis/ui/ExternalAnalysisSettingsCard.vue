<script setup lang="ts">
import AnalysisExport from './AnalysisExport.vue';
import SettingsCard from '@/features/settings/ui/SettingsCard.vue';
import FormCardHeading from '@/shared/ui/forms/FormCardHeading.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import FormRow from '@/shared/ui/forms/FormRow.vue';
import { useExternalAnalysis } from '../useExternalAnalysis';

const { end, maxDate, payload, period, rangeError, start } = useExternalAnalysis();
</script>

<template>
  <SettingsCard id="analysis-settings" class="settings-card--analysis" tone="purple">
    <FormCardHeading icon="goal" tone="green">
      <div>
        <h2>Данные для разбора в нейросети</h2>
        <p>Выберите период. Файл содержит личные записи, которыми вы сможете поделиться самостоятельно.</p>
      </div>
    </FormCardHeading>
    <div class="analysis-period">
      <FormFieldLabel for="analysis-period">Период анализа</FormFieldLabel>
      <select id="analysis-period" v-model="period">
        <option value="week">Текущая неделя</option>
        <option value="month">Текущий месяц</option>
        <option value="custom">Выбрать даты</option>
      </select>
    </div>
    <template v-if="period === 'custom'">
      <FormRow class="analysis-dates">
        <div>
          <FormFieldLabel for="analysis-start">Начало периода</FormFieldLabel>
          <DateInput id="analysis-start" v-model="start" :max="end || maxDate" aria-label="Начало периода анализа" />
        </div>
        <div>
          <FormFieldLabel for="analysis-end">Конец периода</FormFieldLabel>
          <DateInput id="analysis-end" v-model="end" :min="start" :max="maxDate" aria-label="Конец периода анализа" />
        </div>
      </FormRow>
      <p v-if="rangeError" role="status">{{ rangeError }}</p>
    </template>
    <AnalysisExport class="analysis-settings-export" :payload="payload" />
  </SettingsCard>
</template>

<style scoped>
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
