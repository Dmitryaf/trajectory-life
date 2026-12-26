<script setup lang="ts">
import { computed } from 'vue';
import type { UiIconName } from './icons';

const props = defineProps<{ name: UiIconName }>();
const href = computed(() => `/icons/ui-icons.svg#${props.name}`);
</script>

<template>
  <svg class="ui-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
    <!-- These controls also mount after saving while the device is offline. -->
    <path v-if="name === 'edit'" d="m5 16-.75 3.75L8 19 18 9l-3-3L5 16Zm8.5-8.5 3 3" />
    <path v-else-if="name === 'delete'" d="M5 7h14M9 7V4.5h6V7m2 0-.75 12H7.75L7 7m3 4v5m4-5v5" />
    <path v-else-if="name === 'arrow-down'" d="M12 4v12m-4-4 4 4 4-4" />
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
