<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

const props = defineProps<{ kind: 'thought' | 'event' | 'result' | 'reminder'; target?: string; date?: string }>();
const anchor = shallowRef<HTMLElement>();
const moving = ref(false);
let arrival: Animation | undefined;
let preference: MediaQueryList | undefined;

function stop() {
  moving.value = false;
  arrival?.cancel();
}

onMounted(() => {
  preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (preference.matches || document.hidden) {
    return;
  }
  preference.addEventListener('change', stop);
  document.addEventListener('visibilitychange', stop);
  moving.value = true;
  if (!props.target) {
    return;
  }
  const entry = document.getElementById(props.target);
  const mark = entry?.querySelector<HTMLElement>('.archive-entry__icon, summary, .today-mark');
  if (!entry || !mark) {
    return;
  }
  const box = mark.getBoundingClientRect();
  if (
    !box.height ||
    box.top < 0 ||
    box.bottom > window.innerHeight ||
    !mark.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
  ) {
    return;
  }
  anchor.value = mark;
  if (mark.classList.contains('today-mark')) {
    document.addEventListener('input', stop, { once: true });
    if (props.kind === 'thought') {
      arrival = entry.querySelector('span')?.animate?.(
        [
          { transform: 'translateY(4px)', opacity: 0.4 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 380, easing: 'cubic-bezier(.16,.76,.22,1)' },
      );
    }
    return;
  }
  if (props.kind === 'thought') {
    arrival = entry.animate?.(
      [
        { transform: 'perspective(700px) translate(5px,-12px) rotateX(7deg) rotate(-1deg)', opacity: 0.65 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 460, easing: 'cubic-bezier(.16,.76,.22,1)' },
    );
  }
});
onBeforeUnmount(() => {
  stop();
  preference?.removeEventListener('change', stop);
  document.removeEventListener('visibilitychange', stop);
  document.removeEventListener('input', stop);
});
</script>

<template>
  <span v-if="anchor" aria-hidden="true">✓</span>
  <Teleport :to="anchor" :disabled="!anchor">
    <span
      v-if="!anchor || kind !== 'thought'"
      class="journal-mark"
      :class="{ 'on-entry': anchor, moving }"
      :data-mark="kind"
      aria-hidden="true"
    >
      <svg v-if="kind === 'result'" viewBox="0 0 42 32" width="100%" height="100%" fill="none" stroke="currentColor" stroke-linecap="round">
        <path pathLength="1" stroke-width="2.4" d="M4 23 Q14 19 24 11 C35 1 11 2 15 18 C17 26 23 19 26 14 Q25 23 38 14" />
      </svg>
      <span v-else-if="kind === 'event'" class="stamp">{{ date?.slice(-2) }}</span>
      <span v-else-if="kind === 'reminder'" class="ribbon"></span>
      <svg v-else viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M5 4h15l7 7v17H5z M20 4v8h7 M10 17h12 M10 22h8" stroke-linejoin="round" />
      </svg>
    </span>
  </Teleport>
</template>

<style scoped>
:global([data-sonner-toast][data-styled='true'] [data-icon]:has(.journal-mark)) {
  width: 32px;
  height: 32px;
}
.journal-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: none;
  color: var(--desk-accent);
  pointer-events: none;
}
.on-entry {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: var(--desk-sheet);
  border-radius: 50%;
  opacity: 0;
}

.on-entry:where(.today-mark > *) {
  inset: -7px;
  width: 32px;
  height: 32px;
}
.stamp {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 2px solid;
  border-radius: 50%;
  font: italic 17px / 1 var(--desk-type);
  transform: rotate(-9deg);
}
.on-entry[data-mark='reminder'] {
  inset: 0 auto auto -10px;
  width: 14px;
  height: 33px;
  background: transparent;
}
.ribbon {
  display: block;
  width: 14px;
  height: 30px;
  background: linear-gradient(90deg, var(--desk-accent), var(--desk-gilt) 40%, var(--desk-accent));
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 77%, 0 100%);
  transform-origin: top;
}
@media (prefers-reduced-motion: no-preference) {
  .moving.on-entry {
    animation: lift 1700ms ease-out;
  }
  .moving .stamp {
    animation: press 380ms ease-out;
  }
  .moving .ribbon {
    animation: unfold 440ms var(--motion-ease);
  }
  .moving[data-mark='result'] path {
    stroke-dasharray: 1;
    animation: ink 580ms cubic-bezier(0.55, 0.02, 0.28, 1);
  }

  .moving[data-mark='thought'] {
    animation: settle 460ms var(--motion-ease);
  }
}
@keyframes lift {
  0%,
  74% {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
@keyframes ink {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes press {
  from {
    transform: scale(1.36) rotate(-17deg);
    opacity: 0;
  }
  55% {
    transform: scale(0.93) rotate(-9deg);
  }
}
@keyframes unfold {
  from {
    transform: scaleY(0.04) rotate(6deg);
  }
  65% {
    transform: scaleY(1.08) rotate(-3deg);
  }
}
@keyframes settle {
  from {
    transform: translateY(-9px) rotate(-16deg);
    opacity: 0.4;
  }
}
</style>
