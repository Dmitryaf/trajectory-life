<script setup lang="ts">
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import type { ReviewPeriod } from '../periods';

defineProps<{ period: ReviewPeriod; hasJournal: boolean }>();
const impression = defineModel<string>({ required: true });
</script>

<template>
  <div class="period-impression">
    <div class="period-impression__heading">
      <FormFieldLabel :for="`${period}-impression`" class="period-impression__label" optional>
        {{ period === 'week' ? 'Какой для вас была эта неделя?' : 'Каким для вас был этот месяц?' }}
      </FormFieldLabel>
      <a v-if="hasJournal" :href="`#${period}-journal`" class="period-impression__link">
        {{ period === 'week' ? 'Посмотреть записи недели' : 'Посмотреть записи месяца' }}
      </a>
    </div>
    <AutoGrowTextarea :id="`${period}-impression`" v-model="impression" :rows="2" />
  </div>
</template>

<style scoped>
.period-impression__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0 16px;
  margin-block: 16px 8px;
}
.period-impression__label {
  margin: 0;
}
.period-impression__link {
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  color: var(--brand-strong);
  font-size: 13px;
  font-weight: 700;
  text-underline-offset: 3px;
}
</style>
