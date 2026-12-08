<script setup lang="ts">
import { computed, ref } from 'vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import SectionHeading from '@/shared/ui/layout/SectionHeading.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { RouterLink } from 'vue-router';
import AnalysisExport from '@/features/analysis/ui/AnalysisExport.vue';
import type { AiReportPayload } from '@/features/export/report';
import ReviewCueGrid from '@/features/reviews/ui/ReviewCueGrid.vue';
import type { ReviewCue } from '@/features/analytics/reviewCues';
import ReviewNudge from '@/shared/ui/content/ReviewNudge.vue';
import EyebrowText from '@/shared/ui/typography/EyebrowText.vue';

const props = withDefaults(
  defineProps<{
    title: string;
    cues: ReviewCue[];
    loadExport?: () => AiReportPayload;
    sectionId?: string;
    content?: 'combined' | 'cues' | 'external';
  }>(),
  { content: 'combined', sectionId: undefined, loadExport: undefined },
);

const exportOpen = ref(false);
const payload = computed(() => (exportOpen.value ? (props.loadExport?.() ?? null) : null));
</script>

<template>
  <SurfaceCard :id="sectionId" kind="dashboard" class="period-analysis-card">
    <template v-if="content !== 'external'">
      <SectionHeading>
        <div>
          <EyebrowText>Короткий разбор</EyebrowText>
          <h2>{{ title }}</h2>
        </div>
      </SectionHeading>
      <ReviewCueGrid :cues="cues" />
    </template>
    <details
      v-if="content !== 'cues' && loadExport"
      class="period-analysis-card__external"
      @toggle="exportOpen = ($event.currentTarget as HTMLDetailsElement).open"
    >
      <summary>{{ content === 'external' ? title : 'Экспорт для разбора в нейросети' }}</summary>
      <AnalysisExport v-if="exportOpen" class="period-analysis-card__export" :payload="payload" />
      <ReviewNudge class="range-custom-action period-analysis-card__range">
        <div>
          <strong>Данные для анализа за другие даты</strong>
          <p>Выберите точные даты выгрузки в настройках.</p>
        </div>
        <ActionButton :as="RouterLink" variant="secondary" to="/settings#analysis-settings">Перейти к экспорту</ActionButton>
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
.period-analysis-card > .section-heading {
  padding-bottom: 15px;
  border-bottom: 1px solid var(--review-section-divider);
}
.period-analysis-card__external {
  padding-top: 16px;
  border-top: 1px solid var(--review-section-divider);
}
.period-analysis-card__external:first-child {
  padding-top: 0;
  border-top: 0;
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
</style>
