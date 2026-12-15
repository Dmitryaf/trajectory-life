<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import CabinHorizon from './CabinHorizon.vue';
import { cabinHeight, cabinWidth, paintCabin, paintCabinMotion } from './cabinArt';
import { cabinPhase, cabinSeason, nextCabinPhase, type CabinPhase, type CabinSeason } from './cabinTime';

const props = defineProps<{ date?: string; immersive?: boolean; still?: boolean; inset?: boolean }>();
const artwork = ref<HTMLCanvasElement>();
const overlay = ref<HTMLCanvasElement>();
let base: CanvasRenderingContext2D | null = null;
let details: CanvasRenderingContext2D | null = null;
let phase: CabinPhase | undefined;
const view = ref<{ phase: CabinPhase; season: CabinSeason }>();
const paused = ref(true);
let season: CabinSeason | undefined;
let observer: IntersectionObserver | undefined;
let visible = true;
let reduce: MediaQueryList | undefined;
let motionTimer: number | undefined;
let clockTimer: number | undefined;
let ticks = 0;
const previous = ref<HTMLCanvasElement>();
let dissolve: Animation | undefined;

function finishDissolve() {
  dissolve?.cancel();
  dissolve = undefined;
  if (previous.value && previous.value.width > 1) {
    previous.value.width = 1;
  }
}

function fadePreviousScene() {
  const layer = previous.value;
  if (!layer || !base || !phase || !visible || props.still || reduce?.matches || !layer.animate) {
    return;
  }
  if (editing() && !document.activeElement?.matches('input[type=date]')) {
    return;
  }
  finishDissolve();
  layer.width = cabinWidth;
  layer.height = cabinHeight;
  const context = layer.getContext('2d');
  context?.drawImage(base.canvas, 0, 0);
  if (details) {
    context?.drawImage(details.canvas, 0, 0);
  }
  dissolve = layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 620, easing: 'ease-in-out' });
  dissolve.onfinish = finishDissolve;
}

function editing() {
  return document.activeElement?.matches(
    'textarea, select, [contenteditable="true"], input:not([type="checkbox"], [type="radio"], [type="button"])',
  );
}

function animate() {
  motionTimer = undefined;
  paused.value = Boolean(document.hidden || editing() || reduce?.matches || props.still);
  if (paused.value || !visible) {
    finishDissolve();
    return;
  }
  if (!details || !phase || !season) {
    return;
  }
  paintCabinMotion(details, ticks++, phase, season, !props.immersive);
  motionTimer = window.setTimeout(animate, 80);
}

function syncMotion() {
  window.clearTimeout(motionTimer);
  animate();
}

function syncClock() {
  window.clearTimeout(clockTimer);
  if (!base || document.hidden) {
    return;
  }
  const now = new Date();
  const nextPhase = cabinPhase(now);
  const nextSeason = cabinSeason(props.date, now);
  if (nextPhase !== phase || nextSeason !== season) {
    fadePreviousScene();
    phase = nextPhase;
    season = nextSeason;
    view.value = { phase, season };
    paintCabin(base, phase, season, !props.immersive);
    if (details) {
      paintCabinMotion(details, ticks, phase, season, !props.immersive);
    }
  }
  clockTimer = window.setTimeout(syncClock, nextCabinPhase(now));
}

function visibilityChanged() {
  syncClock();
  syncMotion();
}

function focusLeft() {
  queueMicrotask(() => {
    if (base) {
      syncMotion();
    }
  });
}

onMounted(() => {
  base = artwork.value?.getContext('2d', { alpha: false }) ?? null;
  details = overlay.value?.getContext('2d') ?? null;
  if (!base) {
    return;
  }
  reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduce.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', visibilityChanged);
  document.addEventListener('focusin', syncMotion);
  document.addEventListener('focusout', focusLeft);
  if (typeof IntersectionObserver !== 'undefined' && artwork.value) {
    observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncMotion();
    });
    observer.observe(artwork.value);
  }
  visibilityChanged();
});

watch(() => props.date, syncClock);
watch(() => props.still, syncMotion);

onUnmounted(() => {
  finishDissolve();
  window.clearTimeout(motionTimer);
  window.clearTimeout(clockTimer);
  observer?.disconnect();
  reduce?.removeEventListener('change', syncMotion);
  document.removeEventListener('visibilitychange', visibilityChanged);
  document.removeEventListener('focusin', syncMotion);
  document.removeEventListener('focusout', focusLeft);
  base = null;
  details = null;
});
</script>

<template>
  <CabinHorizon v-if="view && !inset" v-bind="view" :paused="paused" />
  <div class="cabin-scene" aria-hidden="true">
    <canvas ref="artwork" :width="cabinWidth" :height="cabinHeight"></canvas>
    <canvas ref="overlay" :width="cabinWidth" :height="cabinHeight" class="cabin-scene__motion"></canvas>
    <canvas ref="previous" width="1" height="1" class="cabin-scene__previous"></canvas>
  </div>
</template>

<style scoped>
.cabin-scene {
  position: relative;
  min-width: 0;
  width: 100%;
  align-self: stretch;
  overflow: clip;
  min-height: 180px;
  background: var(--cabin-wood);
  pointer-events: none;
}
.cabin-scene__previous {
  opacity: 0;
}
.cabin-scene canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 54% 46%;
}
</style>
