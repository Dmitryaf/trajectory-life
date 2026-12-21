<script setup lang="ts">
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import PeriodDetails from './PeriodDetails.vue';

import type { MonthlyReview } from '@/types';
defineProps<{ open: boolean; previousFields: MonthlyReview }>();
defineEmits<{ toggle: [event: Event] }>();
const nextFocus = defineModel<string>('nextFocus', { required: true });
const mainPattern = defineModel<string>('mainPattern', { required: true });
const support = defineModel<string>('support', { required: true });
const obstacle = defineModel<string>('obstacle', { required: true });
const courseChange = defineModel<string>('courseChange', { required: true });
</script>

<template>
  <PeriodDetails class="month-review-context" title="Прежние ответы" :open="open" @toggle="$emit('toggle', $event)">
    <template v-if="previousFields.mainPattern">
      <FormFieldLabel for="month-mainPattern">Что чаще всего повторялось?</FormFieldLabel>
      <AutoGrowTextarea id="month-mainPattern" v-model="mainPattern" :rows="2" />
    </template>
    <template v-if="previousFields.support">
      <FormFieldLabel for="month-support">Что помогало?</FormFieldLabel>
      <AutoGrowTextarea id="month-support" v-model="support" :rows="2" />
    </template>
    <template v-if="previousFields.obstacle">
      <FormFieldLabel for="month-obstacle">Что мешало сильнее всего?</FormFieldLabel>
      <AutoGrowTextarea id="month-obstacle" v-model="obstacle" :rows="2" />
    </template>
    <template v-if="previousFields.courseChange">
      <FormFieldLabel for="month-courseChange">После какого события вы заметили изменения?</FormFieldLabel>
      <AutoGrowTextarea id="month-courseChange" v-model="courseChange" :rows="2" />
    </template>
    <p v-if="previousFields.ifThenPlan" id="month-plan"><strong>Мой план</strong> {{ previousFields.ifThenPlan }}</p>
    <template v-if="previousFields.nextFocus">
      <FormFieldLabel for="month-focus">Прежний фокус на следующий месяц</FormFieldLabel>
      <AutoGrowTextarea id="month-focus" v-model="nextFocus" :rows="2" />
    </template>
  </PeriodDetails>
</template>

<style scoped>
.month-review-context textarea {
  margin-bottom: 9px;
}
</style>
