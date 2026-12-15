<script setup lang="ts">
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import PeriodDetails from './PeriodDetails.vue';

import type { WeeklyReview } from '@/types';
defineProps<{ open: boolean; previousFields: WeeklyReview }>();
defineEmits<{ toggle: [event: Event] }>();
const results = defineModel<string[]>('results', { required: true });
const highlights = defineModel<string[]>('highlights', { required: true });
const stateContext = defineModel<string>('stateContext', { required: true });
const ifThenPlan = defineModel<string>('ifThenPlan', { required: true });
const support = defineModel<string>('support', { required: true });
const obstacle = defineModel<string>('obstacle', { required: true });
</script>

<template>
  <PeriodDetails class="review-context-details" title="Прежние ответы" :open="open" @toggle="$emit('toggle', $event)">
    <template v-for="(answer, index) in previousFields.results" :key="'result-' + index">
      <template v-if="answer.trim()">
        <FormFieldLabel :for="'week-result-' + index">Итог недели {{ index + 1 }}</FormFieldLabel>
        <input :id="'week-result-' + index" v-model="results[index]" type="text" />
      </template>
    </template>
    <template v-for="(answer, index) in previousFields.highlights" :key="'highlight-' + index">
      <template v-if="answer.trim()">
        <FormFieldLabel :for="'week-highlight-' + index">Событие, решение или мысль {{ index + 1 }}</FormFieldLabel>
        <input :id="'week-highlight-' + index" v-model="highlights[index]" type="text" />
      </template>
    </template>
    <template v-if="previousFields.stateContext">
      <FormFieldLabel for="week-context">Что влияло на неделю</FormFieldLabel>
      <AutoGrowTextarea id="week-context" v-model="stateContext" :rows="2" />
    </template>
    <template v-if="previousFields.ifThenPlan">
      <FormFieldLabel for="week-plan">Мой план</FormFieldLabel>
      <AutoGrowTextarea id="week-plan" v-model="ifThenPlan" :rows="2" />
    </template>
    <template v-if="previousFields.support">
      <FormFieldLabel for="week-support">Что помогало?</FormFieldLabel>
      <AutoGrowTextarea id="week-support" v-model="support" :rows="2" />
    </template>
    <template v-if="previousFields.obstacle">
      <FormFieldLabel for="week-obstacle">Что мешало?</FormFieldLabel>
      <AutoGrowTextarea id="week-obstacle" v-model="obstacle" :rows="2" />
    </template>
  </PeriodDetails>
</template>

<style scoped>
.review-context-details input,
.review-context-details textarea {
  margin-bottom: 9px;
}
</style>
