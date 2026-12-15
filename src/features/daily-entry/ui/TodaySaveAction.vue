<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
defineProps<{ dirty: boolean; saved: boolean; disabled: boolean; label: string; notice: string }>();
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
        ><span class="save-arrow"><UiIcon name="arrow-right" /></span>
      </ActionButton>
    </Transition>
    <!-- The existing live notification describes the local write. This seal is only visual. -->
    <div v-if="saved && !dirty" class="day-seal" aria-hidden="true">
      <svg viewBox="0 0 52 52" width="50" height="50" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="26" cy="26" r="25" fill="var(--brand-surface)" />
        <circle cx="26" cy="26" r="20" stroke="var(--cabin-focus)" stroke-dasharray="1 4" />
        <path pathLength="1" d="m16 26 7 7 13-15" stroke="var(--text-inverse)" stroke-width="3.5" />
      </svg>
    </div>
  </Teleport>
</template>
<style scoped>
.floating-save-button,
.day-seal {
  position: fixed;
  right: calc(24px + var(--safe-right));
  bottom: calc(24px + var(--safe-bottom));
  z-index: 70;
  width: 270px;
}
.floating-save-button {
  text-align: left;
  white-space: normal;
  min-height: 52px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  border: 1px solid var(--floating-save-border);
  box-shadow: 0 14px 34px var(--floating-save-shadow);
  font-size: 15px;
}
.save-arrow {
  display: grid;
}
.day-seal {
  display: grid;
  justify-items: end;
  pointer-events: none;
  opacity: 0;
  padding-right: 8px;
}
@media (prefers-reduced-motion: no-preference) {
  .floating-save-button {
    transition:
      var(--control-transition),
      scale var(--motion-base) var(--motion-ease);
  }
  .floating-save-button:active:not(:disabled) {
    scale: 0.975;
    transition-duration: var(--motion-press);
  }
  .save-arrow {
    transition: transform var(--motion-base) var(--motion-ease);
  }
  .floating-save-button:is(:hover, :focus-visible):not(:disabled) .save-arrow {
    transform: translateX(4px);
  }
  .day-seal {
    animation: stamp 680ms ease-out;
  }
  .day-seal path {
    stroke-dasharray: 1;
    animation: draw-check 220ms 105ms var(--motion-ease) backwards;
  }
}
@keyframes stamp {
  0% {
    opacity: 0;
    transform: translateY(3px);
  }
  16%,
  70% {
    opacity: 1;
    transform: translateY(0);
  }
  100% {
    opacity: 0;
    transform: translateY(-6px);
  }
}
@keyframes draw-check {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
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
  .floating-save-button,
  .day-seal {
    right: calc(14px + var(--safe-right));
    left: calc(14px + var(--safe-left));
    bottom: calc(76px + var(--safe-bottom));
    z-index: 19;
    width: auto;
    max-width: 680px;
    margin-inline: auto;
  }
  .floating-save-button {
    min-height: 50px;
    display: flex;
    justify-content: space-between;
    align-items: center;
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
  .floating-save-button,
  .day-seal {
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
