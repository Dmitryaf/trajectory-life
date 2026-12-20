<script setup lang="ts">
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import type { ReviewPeriod } from '../periods';

const props = defineProps<{ period: ReviewPeriod; hasJournal: boolean }>();
function reveal() {
  const list = document.getElementById(props.period + '-journal')?.closest('details');
  if (list) {
    list.open = true;
  }
}
const impression = defineModel<string>({ required: true });
</script>

<template>
  <div class="period-impression">
    <div class="period-impression__heading">
      <FormFieldLabel :for="`${period}-impression`" class="period-impression__label">
        {{ period === 'week' ? 'Какой для вас была эта неделя?' : 'Каким для вас был этот месяц?' }}
      </FormFieldLabel>
      <a v-if="hasJournal" :href="`#${period}-journal`" class="period-impression__link" @click="reveal">
        {{ period === 'week' ? 'Посмотреть записи недели' : 'Посмотреть записи месяца' }}
      </a>
    </div>
    <AutoGrowTextarea :id="`${period}-impression`" v-model="impression" :rows="4" />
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
  font-size: 1rem;
  color: var(--text);
}
.period-impression {
  margin-bottom: 16px;
}
.period-impression__link {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  color: var(--brand-strong);
  font-size: 0.875rem;
  font-weight: 700;
  text-underline-offset: 3px;
}
</style>
