<script setup lang="ts">
defineOptions({ inheritAttrs: false });

defineProps<{ unsaved?: boolean }>();
</script>

<template>
  <article class="settings-card" v-bind="$attrs">
    <slot />
    <p v-if="unsaved" class="settings-card-status" role="status">Есть несохранённые изменения</p>
  </article>
</template>

<style scoped src="./SettingsCard.css"></style>
