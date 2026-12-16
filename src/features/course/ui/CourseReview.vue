<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { courseInPeriod } from '@/model/course';
import { formatDate, todayKey } from '@/services/dates';
import CourseReading from './CourseReading.vue';
const props = defineProps<{ start: string; end: string }>();
const store = useAppStore();
const versions = computed(() => courseInPeriod(store.courses, props.start, props.end < todayKey() ? props.end : todayKey()));
</script>
<template>
  <div class="course-review">
    <details v-if="versions.length" data-disclosure>
      <summary>Что было для меня важно</summary>
      <article v-for="v in versions" :key="v.id">
        <RouterLink :to="{ path: '/course', query: { version: v.id, date: v.date } }">{{
          v.date < start
            ? 'В начале периода'
            : formatDate(v.date) + ' · ' + new Date(v.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
        }}</RouterLink>
        <CourseReading :course="v" />
        <p v-if="v.date >= start && v.closedGoal">
          {{
            v.closedGoal.outcome === 'achieved' ? 'Цель достигнута' : v.closedGoal.outcome === 'stopped' ? 'Отказ от цели' : 'Прежняя цель'
          }}
          · {{ v.closedGoal.title }}
        </p>
        <p v-if="v.date >= start && v.reason">{{ v.reason }}</p>
      </article>
      <p>Что совпало с моими намерениями, а что получилось иначе?</p>
    </details>
    <RouterLink to="/course">{{ versions.length ? 'Пересмотреть ориентиры' : 'Мои ориентиры' }}</RouterLink>
  </div>
</template>
<style scoped>
.course-review {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 18px;
  flex-wrap: wrap;
  margin-block: 8px;
  overflow-wrap: anywhere;
}
.course-review :is(summary, a) {
  cursor: pointer;
  font-size: 0.92rem;
  font-weight: 700;
  color: var(--brand-strong);
  padding-block: 12px;
}
article {
  border-top: 1px solid var(--line);
  padding-top: 16px;
}
article p {
  white-space: pre-wrap;
}
</style>
