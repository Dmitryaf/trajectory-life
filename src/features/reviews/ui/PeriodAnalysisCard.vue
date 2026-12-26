<script setup lang="ts">
import { computed, ref } from 'vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { RouterLink } from 'vue-router';
import AnalysisExport from '@/features/analysis/ui/AnalysisExport.vue';
import type { AiReportPayload } from '@/features/export/report';
import ReviewNudge from '@/shared/ui/content/ReviewNudge.vue';

const props = withDefaults(
  defineProps<{
    loadExport?: () => AiReportPayload;
    sectionId?: string;
  }>(),
  { sectionId: undefined, loadExport: undefined },
);

const exportOpen = ref(false);
const payload = computed(() => (exportOpen.value ? (props.loadExport?.() ?? null) : null));
</script>

<template>
  <SurfaceCard :id="sectionId" kind="dashboard" class="period-analysis-card">
    <details
      v-if="loadExport"
      class="period-analysis-card__external"
      @toggle="exportOpen = ($event.currentTarget as HTMLDetailsElement).open"
    >
      <summary>Подготовить записи для внешней нейросети</summary>
      <AnalysisExport v-if="exportOpen" class="period-analysis-card__export" :payload="payload" />
      <ReviewNudge class="range-custom-action period-analysis-card__range">
        <div>
          <strong>Данные для анализа за другие даты</strong>
          <p>Выберите точный период выгрузки в «Наблюдениях».</p>
        </div>
        <ActionButton :as="RouterLink" variant="secondary" to="/trends#analysis-settings">Выбрать даты</ActionButton>
      </ReviewNudge>
    </details>
  </SurfaceCard>
</template>

<style scoped>
.period-analysis-card {
  position: relative;
  margin-bottom: 16px;
  border-color: var(--line-success);
}
.period-analysis-card__external[open] {
  padding-bottom: 16px;
}
.period-analysis-card__external summary {
  color: var(--brand-strong);
  cursor: pointer;
  font-weight: 650;
}
.period-analysis-card__export {
  margin-top: 16px;
}
.period-analysis-card__range {
  margin-top: 16px;
}
.dashboard-card.period-analysis-card[id] {
  padding: 0;
  background: transparent;
  border: 0;
  box-shadow: none;
  margin: 0;
}
</style>
