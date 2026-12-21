<script setup lang="ts">
import SettingsScreen from '@/features/settings/ui/SettingsScreen.vue';

defineProps<{ initialHash?: string }>();
</script>

<template>
  <SettingsScreen :initial-hash="initialHash" />
</template>
