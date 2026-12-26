<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '@/stores/app';
import { journalRecordPath } from '../journalFeed';
import { courseAt } from '@/model/course';
import { todayKey } from '@/services/dates';
import TodayRecordActions from './TodayRecordActions.vue';
import QuickLine from './QuickLine.vue';
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
const props = defineProps<{
  selectedDate: string;
  remember?: boolean;
  returning?: boolean;
  previous: boolean;
  editing: boolean;
  text: string;
}>();
defineEmits<{ edit: [boolean]; text: [string]; save: []; remove: [] }>();

const store = useAppStore();
const course = computed(() => courseAt(store.courses, props.selectedDate));
const focus = computed(() => course.value?.focus);
const returningToday = computed(() => props.returning && props.selectedDate === todayKey());
const focusLabel = computed(() => {
  if (props.selectedDate !== todayKey()) {
    return 'В этот день для меня было важно';
  }
  return returningToday.value && course.value?.date !== props.selectedDate ? 'Раньше для меня было важно · Перечитать' : 'Мой ориентир';
});
const rows = computed(() =>
  [
    ...store.results
      .filter((r) => r.date === props.selectedDate)
      .map((r) => ({
        record: r,
        createdAt: r.createdAt,
        target: 'journal-result-' + r.id,
        label: r.kind === 'entry' ? 'Запись' : 'Итог',
        to: journalRecordPath('/results', r),
      })),
    ...store.lifeEvents
      .filter((r) => r.date === props.selectedDate)
      .map((r) => ({
        record: r,
        createdAt: r.createdAt,
        target: 'journal-event-' + r.id,
        label: r.type === 'insight' ? 'Мысль' : 'Событие',
        to: journalRecordPath('/events', r),
      })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
);
</script>
<template>
  <section id="write-today" class="today-writing" aria-label="Быстрые записи">
    <slot name="priority">
      <RouterLink
        v-if="!remember && focus && store.settings.showCourseFocus"
        class="focus-strip"
        :to="{ path: '/course', query: selectedDate === todayKey() ? {} : { date: selectedDate } }"
      >
        <small>{{ focusLabel }}</small>
        <span>{{ focus }}</span>
      </RouterLink>
    </slot>
    <QuickLine
      :id="editing ? 'day-note' : undefined"
      :day="selectedDate"
      :returning="returningToday && !rows.length && !store.entryByDate(selectedDate)"
      :editing="editing"
      :text="text"
      @text="$emit('text', $event)"
      @save="$emit('save')"
      @close="$emit('edit', false)"
    >
      <template #previous><slot name="previous" /></template>
      <template v-if="remember" #ideas><slot name="ideas" /></template>
    </QuickLine>
    <div v-if="(previous && !editing) || rows.length" class="today-lines">
      <div v-if="previous && !editing" class="saved-line">
        <button type="button" class="line-main" @click="$emit('edit', true)">
          <strong>Запись</strong>
          <span>{{ text || 'Области дня' }}</span>
          <i class="today-mark" aria-hidden="true"><UiIcon name="arrow-right" /></i>
        </button>
        <TodayRecordActions label="Запись" :previous-text="text" @edit="$emit('edit', true)" @remove="$emit('remove')" />
      </div>
      <div v-for="r in rows" :key="r.to" class="saved-line">
        <RouterLink :id="r.record.id === undefined ? undefined : r.target" class="line-main" :to="r.to">
          <strong>{{ r.label }}</strong>
          <span>{{ r.record.title || r.record.note }}</span>
          <i class="today-mark" aria-hidden="true"><UiIcon name="arrow-right" /></i>
        </RouterLink>
        <TodayRecordActions v-if="r.record.id !== undefined" :record="r.record" :label="r.label" />
      </div>
    </div>
  </section>
</template>
<style scoped>
.today-writing {
  grid-column: 1/-1;
  min-width: 0;
  margin: 0 0 16px;
  padding-inline: clamp(16px, 3vw, 36px);
}
.today-writing:not(:has(.focus-strip)) {
  padding-top: 12px;
}
.focus-strip {
  position: relative;
  display: grid;
  gap: 5px;
  padding: 16px 46px 16px clamp(14px, 2vw, 22px);
  background: linear-gradient(100deg, var(--desk-wash), transparent);
  border-block: 1px solid var(--desk-rule);
  text-decoration: none;
  color: var(--desk-ink);
  overflow-wrap: anywhere;
}
.focus-strip:after {
  content: '→';
  position: absolute;
  top: 50%;
  right: 18px;
  translate: 0 -50%;
  color: var(--desk-leaf);
}
.focus-strip small {
  font-size: 12px;
  color: var(--desk-leaf);
  font-weight: 700;
}
.focus-strip span {
  font: 400 18px/1.35 var(--desk-type);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
button.line-main {
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.line-main {
  min-width: 0;
  flex: 1;
  border-radius: 8px;
  display: grid;
  grid-template-columns: 62px minmax(0, 1fr) 18px;
  gap: 10px;
  align-items: center;
  padding: 14px 12px;
  text-decoration: none;
  color: var(--desk-ink);
  font: 400 17px/1.45 var(--desk-type);
}
.today-mark {
  position: relative;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
}
.today-lines strong {
  color: var(--desk-leaf);
  font: 650 12px/1.3 system-ui;
}
.line-main > span {
  max-width: 42ch;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}
.today-lines {
  margin-top: 12px;
}
.saved-line {
  display: flex;
  padding: 4px;
  gap: 4px;
  align-items: center;
  border-top: 1px solid var(--desk-rule);
}
@media (max-width: 540px) {
  .saved-line .today-mark {
    grid-area: 1 / 2 / 3;
  }
  .line-main {
    grid-template-columns: minmax(0, 1fr) 18px;
    gap: 4px;
    padding-inline: 8px;
  }
}
</style>
