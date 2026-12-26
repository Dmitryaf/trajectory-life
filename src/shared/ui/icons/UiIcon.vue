<script setup lang="ts">
import { computed } from 'vue';
import type { UiIconName } from './icons';

const props = defineProps<{ name: UiIconName }>();
const href = computed(() => `/icons/ui-icons.svg#${props.name}`);
</script>

<template>
  <svg class="ui-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
    <!-- These controls also mount after saving while the device is offline. -->
    <path v-if="name === 'edit'" d="M4 16.5 16.5 4a2.475 2.475 0 0 1 3.5 3.5L7.5 20 3 21l1-4.5ZM14 6.5 17.5 10" />
    <path v-else-if="name === 'delete'" d="M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7" />
    <path v-else-if="name === 'arrow-down'" d="M12 4v16m-6-6 6 6 6-6" />
    <use v-else :href="href" />
  </svg>
</template>

<style scoped>
.ui-icon {
  width: 1em;
  height: 1em;
  display: block;
  fill: none;
  stroke: currentcolor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
