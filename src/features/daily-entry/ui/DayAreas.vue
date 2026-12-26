<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { lifeAreaOptions, type LifeAreaId } from '@/types';
import ChipGroup from '@/shared/ui/forms/ChipGroup.vue';

const props = defineProps<{ areas: LifeAreaId[] }>();
const emit = defineEmits<{ areas: [value: LifeAreaId[]] }>();
function updateAreas(value: string | string[] | null) {
  emit('areas', Array.isArray(value) ? (value as LifeAreaId[]) : []);
}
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
    <div v-show="expanded" id="note-area-options" role="group" aria-label="Области записи">
      <ChipGroup :model-value="areas" :options="options" multiple @update:model-value="updateAreas" />
    </div>
    <div v-if="!expanded && selected.length" class="note-areas__selected">
      <span v-for="area in selected" :key="area.id">{{ area.label }}</span>
    </div>
  </div>
</template>
<style scoped>
.note-areas {
  min-width: 0;
}
.note-areas:has([aria-expanded='true']) {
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
</style>
