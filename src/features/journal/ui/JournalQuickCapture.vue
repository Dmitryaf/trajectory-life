<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '@/stores/app';
import { journalRecordPath } from '../journalFeed';
import { courseAt } from '@/model/course';
import { todayKey } from '@/services/dates';
import QuickLine from './QuickLine.vue';
import { RouterLink } from 'vue-router';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
const props = defineProps<{ selectedDate: string; remember?: boolean; returning?: boolean }>();

const store = useAppStore();
const course = computed(() => courseAt(store.courses, props.selectedDate));
const focus = computed(() => course.value?.focus);
const returningToday = computed(() => props.returning && props.selectedDate === todayKey());
const focusLabel = computed(() => {
  if (props.selectedDate !== todayKey()) {
    return 'В этот день для меня было важно';
  }
  return returningToday.value && course.value?.date !== props.selectedDate
    ? 'Раньше для меня было важно · Перечитать'
    : 'Сейчас для меня важно';
});
const rows = computed(() =>
  [
    ...store.results
      .filter((r) => r.date === props.selectedDate)
      .map((r) => ({ ...r, target: 'journal-result-' + r.id, label: 'Итог', to: journalRecordPath('/results', r) })),
    ...store.lifeEvents
      .filter((r) => r.date === props.selectedDate)
      .map((r) => ({
        ...r,
        target: 'journal-event-' + r.id,
        label: r.type === 'insight' ? 'Мысль' : 'Событие',
        to: journalRecordPath('/events', r),
      })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
);
function createLocation(path: string, kind: string) {
  return {
    path,
    query: {
      create: '1',
      date: props.selectedDate,
      recall: kind,
    },
  };
}
</script>

<template>
  <nav v-if="remember" class="quick-capture" aria-label="Записать за выбранный день">
    <RouterLink
      v-for="item in [
        { kind: 'result', title: 'Итог', icon: 'result' },
        { kind: 'thought', title: 'Мысль', icon: 'note' },
        { kind: 'event', title: 'Событие', icon: 'event' },
      ] as const"
      :key="item.kind"
      :to="createLocation(item.kind === 'result' ? '/results' : '/events', item.kind)"
      :aria-label="item.title"
    >
      <span><UiIcon :name="item.icon" /></span><strong>{{ item.title }}</strong>
    </RouterLink>
  </nav>
  <section v-else id="write-today" class="today-writing" aria-label="Быстрые записи">
    <RouterLink
      v-if="focus && store.settings.showCourseFocus"
      class="focus-strip"
      :to="{ path: '/course', query: selectedDate === todayKey() ? {} : { date: selectedDate } }"
    >
      <small>{{ focusLabel }}</small>
      <span>{{ focus }}</span>
    </RouterLink>
    <QuickLine :day="selectedDate" :returning="returningToday && !rows.length && !store.entryByDate(selectedDate)" />
    <div v-if="rows.length" class="today-lines">
      <RouterLink v-for="r in rows" :id="r.id === undefined ? undefined : r.target" :key="r.to" :to="r.to">
        <strong>{{ r.label }}</strong
        ><span>{{ r.title || r.note }}</span
        ><i class="today-mark" aria-hidden="true"><UiIcon name="arrow-right" /></i>
      </RouterLink>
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
  content: '';
  position: absolute;
  top: -2px;
  right: 17px;
  width: 15px;
  height: 31px;
  background: var(--desk-accent);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 77%, 0 100%);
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
.today-lines a {
  display: grid;
  grid-template-columns: 68px minmax(0, 1fr) 18px;
  gap: 10px;
  align-items: center;
  padding: 14px 0;
  border-top: 1px solid var(--desk-rule);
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
.today-lines span {
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.quick-capture {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0 0 16px;
}
@media (max-width: 360px) {
  .quick-capture a {
    flex-direction: column;
    gap: 2px;
  }
}
.quick-capture a {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 8px 10px;
  border: 1px solid var(--quick-capture-border);
  border-radius: 5px;
  position: relative;
  border-bottom: 2px solid var(--desk-rule);
  background: var(--quick-capture-surface);
  color: var(--navy);
  text-decoration: none;
  box-shadow: none;
}
.quick-capture a:first-child span {
  color: var(--desk-accent);
}
.quick-capture a:last-child span {
  color: var(--desk-leaf);
}
.quick-capture a:hover {
  background: var(--surface-success);
  box-shadow: none;
}
.quick-capture span {
  width: 20px;
  height: 20px;
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  color: var(--more-view-journal-text);
}
.quick-capture strong {
  font-size: 13px;
  line-height: 1.25;
}
</style>
