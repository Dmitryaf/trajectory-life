<script setup lang="ts">
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import FormCardHeading from '@/shared/ui/forms/FormCardHeading.vue';

const note = defineModel<string>({ required: true });
defineProps<{ first: boolean }>();
</script>

<template>
  <SurfaceCard id="day-note" kind="form" class="form-card--daily-summary form-card--wide">
    <FormCardHeading icon="note">
      <div>
        <h2>Заметка дня</h2>
        <p v-if="first">Что сегодня произошло или что вы заметили — даже если день был обычным.</p>
      </div>
      <slot />
    </FormCardHeading>
    <div class="note-paper">
      <textarea
        v-model="note"
        aria-label="Заметка дня"
        rows="2"
        maxlength="240"
        placeholder="Например: после прогулки стало легче собраться с мыслями"
      ></textarea>
      <svg
        class="note-pen"
        viewBox="0 0 36 36"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-linecap="round"
      >
        <path class="note-ink" d="M3 30c1-3 5-2 6-1s2 2 4 0 3-2 6-1" pathLength="1" stroke-width="1.6" />
        <g class="note-nib">
          <path d="m9 27 3-11 7-4 5 5-4 7z" fill="var(--surface-card-surface)" stroke-width="1.6" />
          <path d="m9 27 7-7m8-3 8-11-2-2-11 8" stroke-width="1.6" />
          <circle cx="16" cy="20" r="1.4" fill="currentColor" />
        </g>
      </svg>
    </div>
  </SurfaceCard>
</template>

<style scoped>
.note-paper {
  position: relative;
  --ink: var(--desk-accent, var(--accent-dark));
}
.note-paper textarea {
  --ruled: color-mix(in srgb, var(--muted) 18%, transparent);
  display: block;
  font-family: var(--desk-type);
  font-size: clamp(17px, 2vw, 20px);
  line-height: 1.5;
  padding: 10px 12px 10px 38px;
  border: 1px solid transparent;
  border-radius: 4px;
  background-color: transparent;
  background-image:
    linear-gradient(to right, transparent 29px, color-mix(in srgb, var(--ink) 35%, transparent) 29px 30px, transparent 30px),
    repeating-linear-gradient(to bottom, transparent 0 calc(1.5em - 1px), var(--ruled) calc(1.5em - 1px) 1.5em);
  background-position:
    0 0,
    0 10px;
  background-attachment: local;
  caret-color: var(--accent-dark);
  transition: var(--control-transition);
}
.note-paper textarea:focus {
  background-color: color-mix(in srgb, var(--ink) 8%, var(--surface-card-surface));
  border-color: var(--ink);
  box-shadow: 0 4px 18px color-mix(in srgb, var(--ink) 14%, transparent);
}
.note-pen {
  position: absolute;
  width: 27px;
  top: 9px;
  left: 3px;
  color: var(--ink);
  pointer-events: none;
}
.note-nib {
  transform-origin: 9px 27px;
  transition: transform var(--motion-layout) var(--motion-ease);
}
.note-ink {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset var(--motion-layout) var(--motion-ease);
}
.note-paper:focus-within .note-ink {
  stroke-dashoffset: 0;
}
.note-paper:focus-within .note-nib {
  transform: translateX(9px) rotate(-32deg);
}
@media (prefers-reduced-motion: no-preference) {
  .note-paper:focus-within .note-nib {
    animation: dip-pen 420ms var(--motion-ease);
  }
  .note-paper:focus-within .note-ink {
    transition-delay: 50ms;
  }
}
@keyframes dip-pen {
  0% {
    transform: translate(-2px, -2px) rotate(4deg);
  }
  24% {
    transform: translate(-3px, 1px) rotate(-8deg);
  }
  68% {
    transform: translate(7px, 1px) rotate(-26deg);
  }
  100% {
    transform: translateX(9px) rotate(-32deg);
  }
}
</style>
