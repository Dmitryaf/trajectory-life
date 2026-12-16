<script setup lang="ts">
import type { DailyEntry } from '@/types';
import { actionDirectionLabel } from '@/features/analytics/presentation';
import { formatDate } from '@/services/dates';
defineProps<{ entry: DailyEntry }>();
</script>
<template>
  <details
    v-if="
      entry.focusTitle ||
      entry.actionNote ||
      entry.actionDirection ||
      entry.recordedFields.includes('actionDirection') ||
      entry.externalEvidenceCriterion ||
      entry.focusOutcomeCriterion ||
      entry.focusReviewDate
    "
    class="past-goal"
    data-disclosure
  >
    <summary>Цель на эту дату</summary>
    <strong v-if="entry.focusTitle">{{ entry.focusTitle }}</strong>
    <p v-if="entry.focusOutcomeCriterion">{{ entry.focusOutcomeCriterion }}</p>
    <p v-if="entry.focusReviewDate">
      Дата пересмотра · {{ formatDate(entry.focusReviewDate, { day: 'numeric', month: 'long', year: 'numeric' }) }}
    </p>
    <p v-if="entry.externalEvidenceCriterion">{{ entry.externalEvidenceCriterion }}</p>
    <p v-if="entry.actionDirection">{{ actionDirectionLabel(entry.actionDirection) }}</p>
    <p v-else-if="entry.recordedFields.includes('actionDirection')">Шага по цели не было</p>
    <p v-if="entry.actionNote">{{ entry.actionNote }}</p>
  </details>
</template>
<style scoped>
.past-goal {
  grid-column: 1/-1;
  overflow-wrap: anywhere;
}
summary {
  padding-block: 14px;
  cursor: pointer;
  font-weight: 700;
}
</style>
