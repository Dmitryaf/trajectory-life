<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { formatDate } from '@/services/dates';
import type { Experiment } from '@/types';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import FormCardHeading from '@/shared/ui/forms/FormCardHeading.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import { experimentTextLimits } from '../model';
import ExperimentCompletionPicker from './ExperimentCompletionPicker.vue';

const props = defineProps<{ experiment: Experiment }>();
const completed = defineModel<boolean | null>('completed', { required: true });
const note = defineModel<string>('note', { required: true });
const experimentPeriodLabel = computed(
  () =>
    `${formatDate(props.experiment.startDate, { day: 'numeric', month: 'long' })} — ${formatDate(props.experiment.endDate, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}`,
);
</script>

<template>
  <SurfaceCard id="experiment" kind="form" class="form-card--experiment form-card--wide">
    <FormCardHeading icon="context" tone="orange">
      <div>
        <h2>Эксперимент</h2>
        <p>{{ experiment.title }}</p>
      </div>
      <RouterLink class="card-settings-link" to="/today/experiment">Открыть эксперимент</RouterLink>
    </FormCardHeading>
    <p class="form-context experiment-period">Период: {{ experimentPeriodLabel }}</p>
    <p v-if="experiment.hypothesis" class="form-context">Что хотите узнать: {{ experiment.hypothesis }}</p>
    <ExperimentCompletionPicker v-model="completed" />
    <FormFieldLabel for="experiment-note" optional>Что помогло или помешало?</FormFieldLabel>
    <AutoGrowTextarea
      id="experiment-note"
      v-model="note"
      :rows="2"
      :max-length="experimentTextLimits.dailyNote"
      placeholder="Например: заранее убрал телефон; поздний звонок сбил план"
    />
  </SurfaceCard>
</template>

<style scoped>
.experiment-period {
  margin-bottom: 7px;
  font-weight: 750;
}
</style>
