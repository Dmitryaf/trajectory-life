<script setup lang="ts">
import { computed, ref } from 'vue';
import DiaryMemory from '@/features/journal/ui/DiaryMemory.vue';
import TodayHeaderTools from './TodayHeaderTools.vue';
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import { formatDate } from '@/services/dates';

const props = defineProps<{
  selectedDate: string;
  localToday: string;
  compact: boolean;
  welcome?: boolean;
  showSettings: boolean;
  showYesterday: boolean;
}>();
defineEmits<{ select: [event: Event]; yesterday: [] }>();
const entryDateInput = ref<InstanceType<typeof DateInput>>();
const isToday = computed(() => props.selectedDate === props.localToday);
const selectedDateLabel = computed(() => props.selectedDate.split('-').reverse().join('.'));

function openEntryDatePicker() {
  const input = entryDateInput.value?.element;
  if (!input) {
    return;
  }
  if (typeof input.showPicker === 'function') {
    input.showPicker();
  } else {
    input.click();
  }
}
</script>
<template>
  <CabinHeading
    :date="selectedDate"
    :title="welcome ? 'Первая запись' : isToday ? 'Сегодня' : formatDate(selectedDate, { day: 'numeric', month: 'long', weekday: 'long' })"
    :class="{ 'page-heading--historical': !isToday }"
  >
    <div v-show="!welcome" class="entry-date-picker">
      <span class="entry-date-control">
        <button class="entry-date-control__trigger" type="button" aria-label="Выбрать дату записи" @click="openEntryDatePicker">
          <span aria-hidden="true">{{ selectedDateLabel }}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
            <path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
          </svg>
        </button>
        <DateInput
          ref="entryDateInput"
          :display-value="selectedDate"
          :max="localToday"
          tabindex="-1"
          aria-hidden="true"
          aria-label="Дата записи"
          @click.stop
          @change="$emit('select', $event)"
        />
      </span>
      <TodayHeaderTools v-if="!compact" :show-settings="showSettings" :show-experiments="isToday" />
      <button
        v-if="!compact && showYesterday"
        class="yesterday-recovery"
        type="button"
        aria-label="Добавить запись за вчера"
        @click="$emit('yesterday')"
      >
        Записать вчера
      </button>
    </div>
    <slot />
    <DiaryMemory v-if="isToday && !compact" :today="localToday" />
  </CabinHeading>
</template>
<style scoped src="./TodayCabinControls.css"></style>
