<script setup lang="ts">
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import ReviewPeriodNavigation from './ReviewPeriodNavigation.vue';

defineProps<{
  title: string;
  summary?: string;
  href?: string;
  saved?: boolean;
  period?: 'week' | 'month';
  anchor?: string;
}>();
</script>

<template>
  <CabinHeading :title="title" :date="anchor" :summary="summary" compact>
    <a v-if="href" class="review-jump" :href="href"
      >{{ saved ? 'Открыть мой обзор' : 'Записать вывод' }} <span><UiIcon name="arrow-down" /></span
    ></a>
  </CabinHeading>
  <ReviewPeriodNavigation v-if="period && anchor" :period="period" :anchor="anchor" />
</template>

<style scoped>
.review-jump {
  display: inline-flex;
  justify-self: start;
  align-items: center;
  gap: 9px;
  min-height: 44px;
  margin-top: 6px;
  padding: 8px 14px;
  border: 1px solid var(--cabin-line);
  border-radius: 12px;
  background: var(--cabin-control);
  color: var(--cabin-text);
  font-size: 13px;
  font-weight: 750;
  text-decoration: none;
}
.review-jump span {
  color: var(--cabin-focus);
  font-size: 16px;
}
</style>
