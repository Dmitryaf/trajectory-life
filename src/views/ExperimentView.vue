<script setup lang="ts">
import { RouterLink } from 'vue-router';
import ExperimentSettingsCard from '@/features/experiments/ui/ExperimentSettingsCard.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
</script>

<template>
  <PageShell inner class="experiment-page">
    <RouterLink class="experiment-page__back" to="/today">Вернуться к ежедневной записи</RouterLink>
    <ExperimentSettingsCard />
  </PageShell>
</template>

<style scoped>
.experiment-page {
  max-width: 760px;
  margin-inline: auto;
}
.experiment-page__back {
  display: inline-flex;
  max-width: 53%;
  margin-bottom: 18px;
  min-height: 44px;
  align-items: center;
  color: var(--accent-dark);
  font-weight: 650;
}
</style>
