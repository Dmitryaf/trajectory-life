<script setup lang="ts">
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';

defineProps<{ showSettings: boolean }>();
</script>

<template>
  <RouterLink
    v-if="showSettings"
    title="Настроить главную"
    class="today-header-tools__link"
    to="/settings#daily-blocks"
    aria-label="Настроить главную"
  >
    <UiIcon name="settings" />
  </RouterLink>
</template>

<style scoped>
.today-header-tools__link {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  width: 44px;
  border-radius: 50%;
  transition: var(--control-transition);
  color: inherit;
  text-decoration: none;
  font-size: 12px;
  line-height: 1.2;
}
.today-header-tools__link:is(:hover, :focus-visible, :active) {
  background: var(--cabin-control);
  color: var(--mint);
}
.today-header-tools__link:focus-visible {
  outline-color: var(--mint);
}
.today-header-tools__link :deep(.ui-icon) {
  font-size: 20px;
}
</style>
