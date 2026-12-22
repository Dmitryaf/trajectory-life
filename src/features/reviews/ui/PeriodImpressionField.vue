<script setup lang="ts">
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import type { ReviewPeriod } from '../periods';

defineProps<{ period: ReviewPeriod }>();
const impression = defineModel<string>({ required: true });
</script>

<template>
  <div class="period-impression">
    <div class="period-impression__heading">
      <FormFieldLabel :for="`${period}-impression`" class="period-impression__label">
        {{ period === 'week' ? 'Как прошла эта неделя?' : 'Как прошёл этот месяц?' }}
      </FormFieldLabel>
    </div>
    <AutoGrowTextarea :id="`${period}-impression`" v-model="impression" :rows="4" placeholder="Ваши мысли, впечатления и выводы…" />
  </div>
</template>

<style scoped>
.period-impression__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0 16px;
  margin-block: 0 8px;
}
.period-impression__label {
  margin: 0;
  font-size: 1rem;
  color: var(--text);
}
.period-impression {
  margin-bottom: 16px;
}
.period-impression .period-impression__label {
  font: 400 clamp(22px, 2.2vw, 29px)/1.22 var(--desk-type);
  letter-spacing: -0.02em;
  color: var(--desk-ink);
}
.period-impression :deep(textarea) {
  min-height: 192px;
  border: 0;
  box-shadow: none;
  background: repeating-linear-gradient(transparent 0 31px, var(--desk-rule) 31px 32px), var(--desk-writing);
  padding: 2px 8px;
  line-height: 32px;
  font-family: var(--desk-type);
  font-size: 18px;
  color: var(--desk-ink);
}
.period-impression :deep(textarea:focus-visible) {
  outline: 2px solid var(--desk-accent);
}
.period-impression :deep(textarea::placeholder) {
  font-size: 16px;
}
@media (max-width: 850px) {
  .period-impression :deep(textarea) {
    min-height: 128px;
  }
}
</style>
