<script setup lang="ts">
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';

defineProps<{ showSettings: boolean; showExperiments: boolean }>();
</script>

<template>
  <div v-if="showSettings || showExperiments" class="today-header-tools">
    <RouterLink v-if="showSettings" class="today-header-tools__link" to="/settings#daily-blocks" aria-label="Настроить главную">
      <UiIcon name="settings" /> Настроить
    </RouterLink>
    <RouterLink v-if="showExperiments" class="today-header-tools__link" to="/course">Мои ориентиры</RouterLink>
    <RouterLink v-if="showExperiments" class="today-header-tools__link" to="/today/experiment">Эксперименты</RouterLink>
  </div>
</template>

<style scoped>
.today-header-tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-control) var(--space-action);
}
.today-header-tools__link {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 6px 2px;
  color: inherit;
  text-decoration: none;
  font-size: 12px;
  line-height: 1.2;
}
.today-header-tools__link:hover {
  color: var(--mint);
}
.today-header-tools__link:focus-visible {
  outline-color: var(--mint);
}
.today-header-tools__link :deep(.ui-icon) {
  font-size: 16px;
}
@media (max-width: 360px) {
  .today-header-tools {
    grid-column: 1 / -1;
  }
}
</style>
