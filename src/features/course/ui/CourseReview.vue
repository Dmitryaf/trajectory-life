<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { formatDate, todayKey } from '@/services/dates';
import { recordsForReview } from '../reviewPeriods';
import CourseReading from './CourseReading.vue';

const props = defineProps<{ start: string; end: string; reading?: boolean }>();
const store = useAppStore();
const open = ref(false);
const end = computed(() => (props.end < todayKey() ? props.end : todayKey()));
const hasCourse = computed(() => props.start <= end.value && store.courses.some((v) => v.date <= end.value));
const periods = computed(() =>
  open.value ? recordsForReview(store.courses, props.start, end.value, store.results, store.lifeEvents) : [],
);
const shortDate = (date: string) => formatDate(date, { day: 'numeric', month: 'short' });
function toggle(event: Event) {
  open.value = (event.currentTarget as HTMLDetailsElement).open;
}
</script>
<template>
  <div v-if="!reading || hasCourse" class="course-review">
    <details v-if="hasCourse" data-disclosure @toggle="toggle">
      <summary>Что было для меня важно</summary>
      <article v-for="group in periods" :key="group.from">
        <header>
          <strong
            >{{ shortDate(group.from) }}<template v-if="group.from !== group.to"> — {{ shortDate(group.to) }}</template></strong
          >
          <RouterLink
            :to="{ path: '/more', query: { from: group.from, to: group.to } }"
            :aria-label="'К записям за период с ' + shortDate(group.from) + ' по ' + shortDate(group.to)"
            >К записям →</RouterLink
          >
        </header>
        <div v-for="v in group.versions" :key="v.id" class="intention">
          <small v-if="group.versions.length > 1">{{
            new Date(v.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
          }}</small>
          <p>{{ v.focus || v.goal || v.direction || v.character || v.protect }}</p>
          <div v-if="v.protect && v.focus" class="protected">{{ v.protect }}</div>
          <div v-if="v.date >= start && v.reason" class="reason">Причина изменения · {{ v.reason }}</div>
          <details data-disclosure>
            <summary>Ориентиры на эту дату</summary>
            <CourseReading :course="v" />
            <p v-if="v.date >= start && v.closedGoal">
              {{
                v.closedGoal.outcome === 'achieved'
                  ? 'Цель достигнута'
                  : v.closedGoal.outcome === 'stopped'
                    ? 'Отказ от цели'
                    : 'Прежняя цель'
              }}
              · {{ v.closedGoal.title }}
            </p>
            <RouterLink :to="{ path: '/course', query: { version: v.id, date: v.date } }">Открыть эту версию</RouterLink>
          </details>
        </div>
        <ul v-if="group.preview.length">
          <li v-for="entry in group.preview" :key="entry.label">
            <small>{{ shortDate(entry.date) }} · {{ entry.label }}</small>
            <span>{{ entry.text }}</span>
          </li>
        </ul>
      </article>
    </details>
    <RouterLink v-if="!reading" to="/course">{{ hasCourse ? 'Пересмотреть ориентиры' : 'Мои ориентиры' }}</RouterLink>
  </div>
</template>
<style scoped>
.course-review {
  width: 100%;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 0 12px;
  overflow-wrap: anywhere;
  margin-block: 8px;
}
.course-review > details[open] {
  width: 100%;
}
summary,
a {
  padding-block: 12px;
  cursor: pointer;
  color: var(--brand-strong);
  font-size: 0.92rem;
  font-weight: 650;
}
article {
  padding: 8px 0 16px;
  border-block-start: 1px solid var(--desk-rule);
}
header {
  display: flex;
  gap: 0 12px;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
}
.intention {
  border-inline-start: 3px solid var(--desk-accent);
  padding-inline-start: 14px;
}
.intention + .intention {
  margin-top: 12px;
}
.intention > p {
  margin: 0 0 6px;
  font: 400 1.25rem/1.35 var(--desk-type);
  white-space: pre-wrap;
  color: var(--desk-ink);
}
.protected,
.reason {
  font-size: 0.93rem;
  white-space: pre-wrap;
  line-height: 1.55;
}
.reason,
small {
  color: var(--muted);
}
.intention summary {
  font-size: 0.85rem;
}
ul {
  list-style: none;
  padding: 0;
  margin: 6px 0 0;
}
li {
  display: grid;
  grid-template-columns: 9rem 1fr;
  gap: 4px 12px;
  padding: 10px 0;
  border-block-start: 1px solid var(--desk-rule);
  line-height: 1.45;
}
li span {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
@media (max-width: 620px) {
  li {
    grid-template-columns: 1fr;
  }
}
</style>
