<script setup lang="ts">
import CoursePage from '@/features/course/ui/CoursePage.vue';
import { useRoute } from 'vue-router';
const route = useRoute();
</script>
<template><CoursePage :key="route.fullPath" /></template>
