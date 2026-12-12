<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
defineProps<{ dirty: boolean; disabled: boolean; label: string; notice: string }>();
defineEmits<{ save: [] }>();
</script>
<template>
  <Teleport to="body">
    <Transition name="floating-save">
      <ActionButton
        v-if="dirty"
        variant="primary"
        class="floating-save-button"
        type="button"
        :disabled="disabled"
        :aria-label="label"
        :aria-describedby="notice ? 'daily-save-status' : undefined"
        @click="$emit('save')"
      >
        <span
          >{{ label }}<small v-if="notice" id="daily-save-status" class="entry-change-notice" aria-live="polite">{{ notice }}</small></span
        ><span><UiIcon name="arrow-right" /></span>
      </ActionButton>
    </Transition>
  </Teleport>
</template>
<style scoped>
.floating-save-button {
  position: fixed;
  text-align: left;
  white-space: normal;
  right: calc(24px + var(--safe-right));
  bottom: calc(24px + var(--safe-bottom));
  z-index: 70;
  width: 270px;
  min-height: 52px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  border: 1px solid var(--floating-save-border);
  box-shadow: 0 14px 34px var(--floating-save-shadow);
  font-size: 15px;
}

.floating-save-enter-active,
.floating-save-leave-active {
  transition:
    opacity var(--motion-fast) var(--motion-ease),
    transform var(--motion-fast) var(--motion-ease);
}

.floating-save-enter-from,
.floating-save-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (max-width: 720px) {
  .floating-save-button {
    right: calc(14px + var(--safe-right));
    left: calc(14px + var(--safe-left));
    bottom: calc(76px + var(--safe-bottom));
    z-index: 19;
    width: auto;
    max-width: 680px;
    min-height: 50px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-inline: auto;
    border: 1px solid var(--floating-save-border);
    box-shadow: 0 14px 34px var(--floating-save-shadow);
    transform: none;
  }

  .floating-save-enter-from,
  .floating-save-leave-to {
    opacity: 0;
    transform: translateY(6px);
  }
}
@media (min-width: 721px) and (max-width: 979px) {
  .floating-save-button {
    bottom: calc(112px + var(--safe-bottom));
  }
}

.entry-change-notice {
  display: block;
  margin-top: 3px;
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.35;
  color: var(--text-inverse);
}
</style>
