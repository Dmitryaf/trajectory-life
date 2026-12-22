<script setup lang="ts">
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import ReviewPeriodNavigation from './ReviewPeriodNavigation.vue';

defineProps<{
  title: string;
  summary?: string;
  period?: 'week' | 'month';
  anchor?: string;
}>();
</script>

<template>
  <CabinHeading :title="title" :date="anchor" :summary="summary" compact />
  <ReviewPeriodNavigation v-if="period && anchor" :period="period" :anchor="anchor" />
</template>
