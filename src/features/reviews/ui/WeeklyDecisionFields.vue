<script setup lang="ts">
import { computed } from 'vue';
import type { WeeklyReview } from '@/types';
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import EyebrowText from '@/shared/ui/typography/EyebrowText.vue';
import { weeklyDecisionText } from '../decisionText';
import PeriodDetails from './PeriodDetails.vue';

const props = defineProps<{ previousReview?: WeeklyReview; previousFields: WeeklyReview }>();
const decision = defineModel<string>('decision', { required: true });
const outcome = defineModel<string>('outcome', { required: true });
const decisionTarget = ['#week-decision', '#week-outcome'].includes(window.location.hash);
const previousDecision = computed(() => weeklyDecisionText(props.previousReview));
</script>
<template>
  <PeriodDetails
    title="Решение на следующую неделю"
    :open="Boolean(previousFields.nextLever || previousFields.previousPlanOutcome || decisionTarget)"
  >
    <template v-if="previousDecision || previousReview?.ifThenPlan || previousFields.previousPlanOutcome">
      <div v-if="previousDecision || previousReview?.ifThenPlan" class="previous-plan">
        <EyebrowText>Решение из прошлого обзора</EyebrowText>
        <p v-if="previousDecision"><strong>Вы решили:</strong> {{ previousDecision }}</p>
        <p v-if="previousReview?.ifThenPlan"><strong>План:</strong> {{ previousReview.ifThenPlan }}</p>
      </div>
      <FormFieldLabel for="week-outcome">Что получилось с этим решением?</FormFieldLabel>
      <AutoGrowTextarea id="week-outcome" v-model="outcome" :rows="2" />
    </template>
    <FormFieldLabel for="week-decision">Что продолжить или изменить на следующей неделе?</FormFieldLabel
    ><AutoGrowTextarea id="week-decision" v-model="decision" :rows="2" />
  </PeriodDetails>
</template>
<style scoped>
.previous-plan {
  margin-bottom: 10px;
  padding: 12px 14px;
  border: 1px solid var(--week-data-border);
  border-radius: 12px;
  background: var(--week-data-surface);
}
.previous-plan p {
  margin: 5px 0 0;
  color: var(--week-data-text);
  font-size: 13px;
  line-height: 1.45;
}
</style>
