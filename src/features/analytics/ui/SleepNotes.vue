<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { formatDate, formatMinutes } from '@/services/dates';
import type { DailyEntry } from '@/types';
import PeriodDetails from '@/features/reviews/ui/PeriodDetails.vue';

const props = defineProps<{ entries: DailyEntry[] }>();
const notes = computed(() => props.entries.filter((entry) => entry.sleepNote?.trim()).sort((a, b) => b.date.localeCompare(a.date)));
const date = ref('');
const selected = computed(() => notes.value.find((entry) => entry.date === date.value) ?? notes.value[0]);
</script>

<template>
  <PeriodDetails v-if="selected" :title="`Заметки о сне · ${notes.length}`">
    <div class="sleep-reading">
      <label
        >Дата пробуждения
        <select :value="selected.date" @change="date = ($event.target as HTMLSelectElement).value">
          <option v-for="entry in notes" :key="entry.date" :value="entry.date">
            {{ formatDate(entry.date, { day: 'numeric', month: 'long', year: 'numeric' })
            }}{{ entry.sleepMinutes !== null ? ' · ' + formatMinutes(entry.sleepMinutes) : '' }}
          </option>
        </select>
      </label>
      <p aria-live="polite">{{ selected.sleepNote }}</p>
      <RouterLink :to="`/today?date=${selected.date}#sleep-note`">Открыть запись дня</RouterLink>
    </div>
  </PeriodDetails>
</template>
<style scoped>
.sleep-reading {
  display: grid;
  gap: 12px;
  padding-bottom: 16px;
  overflow-wrap: anywhere;
  grid-template-columns: minmax(0, 1fr);
}
.sleep-reading label {
  display: grid;
  gap: 6px;
  max-width: 340px;
}
.sleep-reading p {
  white-space: pre-wrap;
  margin: 0;
  line-height: 1.55;
}
</style>
