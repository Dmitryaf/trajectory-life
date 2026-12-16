<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { lifeAreaOptions, type LifeAreaId } from '@/types';
import AutoGrowTextarea from '@/shared/ui/forms/AutoGrowTextarea.vue';
import ChipGroup from '@/shared/ui/forms/ChipGroup.vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import FormCardHeading from '@/shared/ui/forms/FormCardHeading.vue';

const note = defineModel<string>({ required: true });
const props = defineProps<{ first: boolean; areas: LifeAreaId[] }>();
const emit = defineEmits<{ areas: [value: string | string[] | null] }>();
const store = useAppStore();
const expanded = ref(false);
const options = computed(() => {
  const { activeLifeAreas, customLifeAreaOptions } = store.settings;
  const all = [...lifeAreaOptions, ...customLifeAreaOptions.filter((item) => !item.archived || props.areas.includes(item.id))];
  return all.sort((a, b) => Number(activeLifeAreas.includes(b.id)) - Number(activeLifeAreas.includes(a.id)));
});
const selected = computed(() => options.value.filter((item) => props.areas.includes(item.id)));
</script>

<template>
  <SurfaceCard id="day-note" kind="form" class="form-card--daily-summary form-card--wide">
    <FormCardHeading icon="note">
      <div>
        <h2>Заметка дня</h2>
        <p v-if="first">Что сегодня произошло или что вы заметили? Можно написать пару слов.</p>
      </div>
      <slot />
    </FormCardHeading>
    <div class="note-paper">
      <AutoGrowTextarea v-model="note" aria-label="Заметка дня" :rows="3" :max-length="4000" placeholder="Как прошёл день?" />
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
    <div class="note-tools">
      <div id="life-areas" class="note-areas">
        <div class="note-areas__row">
          <button
            type="button"
            class="note-areas__trigger"
            :aria-expanded="expanded"
            aria-controls="note-area-options"
            @click="expanded = !expanded"
          >
            <span aria-hidden="true">{{ expanded ? '−' : '+' }}</span> {{ expanded ? 'Свернуть области' : 'Добавить область' }}
          </button>
          <RouterLink v-if="expanded" class="card-settings-link" to="/settings#life-areas">Настроить</RouterLink>
        </div>
        <div v-show="expanded" id="note-area-options" role="group" aria-label="Области заметки">
          <ChipGroup :model-value="areas" :options="options" multiple @update:model-value="emit('areas', $event)" />
        </div>
        <div v-if="!expanded && selected.length" class="note-areas__selected">
          <span v-for="area in selected" :key="area.id">{{ area.label }}</span>
        </div>
      </div>
      <slot name="ideas">
        <details class="note-ideas">
          <summary>Не знаю, о чём написать</summary>
          <ul>
            <li>Как прошёл ваш день?</li>
            <li>О чём вы думали по дороге домой?</li>
            <li>Что сегодня порадовало или расстроило?</li>
            <li>Чего хотелось, но так и не получилось сделать?</li>
            <li>Чем запомнился вечер?</li>
          </ul>
        </details>
      </slot>
    </div>
  </SurfaceCard>
</template>

<style scoped>
.note-tools {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  column-gap: 16px;
}
.note-areas {
  min-width: 0;
}
.note-areas:has([aria-expanded='true']),
.note-ideas[open] {
  flex-basis: 100%;
}
.note-areas__row,
.note-areas__selected {
  display: flex;
  align-items: center;
  gap: 6px 12px;
  flex-wrap: wrap;
}
.note-areas__trigger {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  gap: 6px;
  padding: 0;
  background: none;
  color: var(--desk-leaf);
  font-size: 0.875rem;
  font-weight: 650;
  border: 0;
  cursor: pointer;
}
.note-areas__trigger span {
  font-size: 1.25rem;
}
.note-areas__selected span {
  color: var(--chip-selected-text);
  background: var(--chip-selected-surface);
  border-radius: 9px;
  padding: 5px 10px;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}
.note-ideas {
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--text);
}
.note-ideas summary {
  cursor: pointer;
  min-height: 44px;
  padding-block: 12px;
  color: var(--desk-leaf);
  font-weight: 650;
}
.note-ideas ul {
  margin: 0 0 8px;
  padding-left: 20px;
  display: grid;
  gap: 6px;
}
.note-paper {
  position: relative;
  --ink: var(--desk-accent, var(--accent-dark));
}
.note-paper :deep(textarea) {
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
.note-paper :deep(textarea:focus) {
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
