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
const previousPlan = computed(() => props.previousReview?.ifThenPlan.trim());
</script>
<template>
  <aside v-if="previousDecision || previousPlan" class="previous-plan">
    <EyebrowText>Решение из прошлого обзора</EyebrowText>
    <p v-if="previousDecision">{{ previousDecision }}</p>
    <p v-if="previousPlan && previousPlan !== previousDecision">{{ previousPlan }}</p>
  </aside>
  <slot />
  <PeriodDetails
    title="Решение на следующую неделю"
    :open="Boolean(previousFields.nextLever || previousFields.previousPlanOutcome || decisionTarget)"
  >
    <template v-if="previousDecision || previousPlan || previousFields.previousPlanOutcome">
      <FormFieldLabel for="week-outcome">Что получилось с этим решением?</FormFieldLabel>
      <AutoGrowTextarea id="week-outcome" v-model="outcome" :rows="2" />
    </template>
    <FormFieldLabel for="week-decision">Что продолжить или изменить на следующей неделе?</FormFieldLabel
    ><AutoGrowTextarea id="week-decision" v-model="decision" :rows="2" />
  </PeriodDetails>
</template>
<style scoped>
.previous-plan {
  margin: 8px 0 16px;
  padding: 10px 16px;
  background: linear-gradient(90deg, var(--desk-wash), transparent);
  border-inline-start: 3px solid var(--desk-accent);
  overflow-wrap: anywhere;
}
.previous-plan p {
  margin: 5px 0 0;
  white-space: pre-wrap;
  color: var(--desk-ink);
  font: 400 1.12rem/1.45 var(--desk-type);
}
</style>
