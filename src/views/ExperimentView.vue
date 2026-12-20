<script setup lang="ts">
import SectionIntro from '@/features/first-use/ui/SectionIntro.vue';
import DirectionTabs from '@/features/course/ui/DirectionTabs.vue';
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import ExperimentSettingsCard from '@/features/experiments/ui/ExperimentSettingsCard.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
</script>

<template>
  <PageShell class="experiment-page">
    <CabinHeading title="Мои ориентиры" compact /><DirectionTabs />
    <SectionIntro topic="experiment" title="Что хочется проверить на своём опыте?"
      >Допустим, вы думаете, что будете лучше высыпаться, если перестанете брать телефон в кровать. Попробуйте провести так неделю и
      запишите, что изменилось.</SectionIntro
    >
    <ExperimentSettingsCard />
  </PageShell>
</template>

<style scoped>
.experiment-page {
  max-width: 760px;
  margin-inline: auto;
}
</style>
