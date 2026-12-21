<script setup lang="ts">
import { RouterLink } from 'vue-router';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
defineProps<{ saveAction: { dirty: boolean; saving: boolean; disabled: boolean; label: string; notice: string } }>();
</script>
<template>
  <div class="recall-actions form-card--wide">
    <ActionButton
      type="submit"
      :busy="saveAction.saving"
      busy-label="Сохраняю…"
      :disabled="!saveAction.dirty || saveAction.disabled"
      aria-describedby="recall-status"
      >{{ saveAction.label }}</ActionButton
    >
    <RouterLink class="card-settings-link" to="/more">Открыть мою историю</RouterLink>
    <small id="recall-status" role="status">{{ saveAction.notice }}</small>
  </div>
</template>
<style scoped>
.recall-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 0 14px;
}
.recall-actions small {
  flex-basis: 100%;
  min-height: 2.8em;
  color: var(--muted);
}
</style>
