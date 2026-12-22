<script setup lang="ts">
import PageShell from '@/shared/ui/layout/PageShell.vue';
</script>
<template>
  <div class="today-workspace" data-desk>
    <PageShell class="page--today"><slot /></PageShell>
  </div>
</template>
<style scoped src="./TodayDesk.css"></style>
