<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import type { CabinPhase, CabinSeason } from './cabinTime';
import { paintShoreline } from './shoreline';

const props = defineProps<{ phase: CabinPhase; season: CabinSeason; paused: boolean }>();
const sky = ref<HTMLCanvasElement>();
const bank = ref<HTMLCanvasElement>();
let dark: MediaQueryList | undefined;
let observer: ResizeObserver | undefined;
let raf = 0;
let lastPainting = '';

function draw() {
  if (!sky.value || !bank.value || document.hidden) {
    return;
  }
  const scale = Math.max(1 / window.devicePixelRatio, innerWidth / 1920, innerHeight / 1200);
  const width = Math.ceil(innerWidth / scale);
  const height = Math.ceil(innerHeight / scale);
  const painting = [width, height, props.phase, props.season, dark?.matches].join('/');
  if (lastPainting === painting) {
    return;
  }
  lastPainting = painting;
  for (const canvas of [sky.value, bank.value]) {
    canvas.width = width;
    canvas.height = height;
  }
  paintShoreline(sky.value, bank.value, props.phase, props.season, dark?.matches ?? false);
}

function shift() {
  raf = 0;
  if (props.paused || document.hidden || !bank.value) {
    return;
  }
  const amount = Math.min(scrollY / innerHeight, 1);
  bank.value.style.transform = 'translate3d(0,' + -amount * 6 + '%,0)';
}
function scroll() {
  if (!props.paused && !raf) {
    raf = requestAnimationFrame(shift);
  }
}
function resume() {
  if (!document.hidden) {
    draw();
    shift();
  }
}
onMounted(() => {
  dark = window.matchMedia('(prefers-color-scheme: dark)');
  dark.addEventListener('change', draw);
  if (sky.value?.parentElement && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(draw);
    observer.observe(sky.value.parentElement);
  } else {
    window.addEventListener('resize', draw);
  }
  draw();
  shift();
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('scroll', scroll, { passive: true });
});
watch(() => [props.phase, props.season], draw);
watch(() => props.paused, shift);
onUnmounted(() => {
  dark?.removeEventListener('change', draw);
  observer?.disconnect();
  window.removeEventListener('resize', draw);
  window.removeEventListener('scroll', scroll);
  document.removeEventListener('visibilitychange', resume);
  cancelAnimationFrame(raf);
});
</script>

<template>
  <Teleport to="body">
    <div class="cabin-horizon" aria-hidden="true" :data-paused="paused" :data-season="season" :data-phase="phase">
      <canvas ref="sky"></canvas>
      <canvas ref="bank" class="shoreline"></canvas>
      <div
        v-for="i in 20"
        :key="i"
        class="glow"
        :style="{
          left: ((i * 37) % 99) + '%',
          top: ((i * 31) % 89) + 10 + '%',
          animationDelay: -i * 1.35 + 's',
          animationDuration: 8 + (i % 6) * 1.8 + 's',
        }"
      ></div>
    </div>
  </Teleport>
</template>
<style scoped>
:global(body:has(.cabin-horizon)) {
  isolation: isolate;
}
.cabin-horizon {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: -1;
  background: var(--page);
}
.cabin-horizon canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.cabin-horizon .shoreline {
  height: 113%;
}
.cabin-horizon::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, var(--desk-sky) 0%, transparent 23%, transparent 62%, var(--desk-shade) 100%);
}
.glow {
  position: absolute;
  width: 4px;
  border-radius: 50%;
  height: 4px;
  background: var(--cabin-focus);
  box-shadow: 0 0 7px 2px var(--cabin-focus);
  opacity: 0.66;
}
@media (prefers-reduced-motion: no-preference) {
  .glow {
    animation: drift 9s linear infinite;
  }
  [data-season='winter'] .glow {
    animation-name: snow;
    box-shadow: none;
  }
  [data-paused='true'] .glow {
    animation-play-state: paused;
  }
}
@keyframes drift {
  0%,
  100% {
    opacity: 0;
    transform: translate(0, 14px);
  }
  30% {
    opacity: 0.68;
  }
  55% {
    opacity: 0.2;
    transform: translate(-12px, -12px);
  }
  80% {
    opacity: 1;
  }
  99% {
    opacity: 0;
    transform: translate(7px, -44px);
  }
}
@keyframes snow {
  0%,
  100% {
    opacity: 0;
    transform: translate(0, -16vh);
  }
  36% {
    opacity: 0.7;
    transform: translate(14px, -5vh);
  }
  70% {
    opacity: 0.52;
  }
  99% {
    opacity: 0;
    transform: translate(0, 18vh);
  }
}
</style>
