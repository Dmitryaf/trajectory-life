<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { courseAt, initialCourse } from '@/model/course';
import { isActiveReminder } from '@/model/selfReminder';
import { todayKey } from '@/services/dates';
import { useAppStore } from '@/stores/app';
import { useReviewReminders } from '../useReviewReminders';

const store = useAppStore();
const reminders = useReviewReminders();
const current = computed(() => courseAt(store.courses, todayKey()) ?? initialCourse(store.settings));
const hasCourse = computed(() => Boolean(current.value.direction.trim() || current.value.goal.trim()));
const principles = computed(() =>
  store.selfReminders
    .filter((item) => item.category === 'principle' && isActiveReminder(item))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 5),
);
const visible = ref((hasCourse.value || principles.value.length > 0) && reminders?.claimOrientation());
</script>

<template>
  <section v-if="visible" class="weekly-reading" aria-label="Мои ориентиры">
    <details>
      <summary>Перечитать ориентиры</summary>
      <template v-if="hasCourse">
        <h3 v-if="current.direction.trim()">Направление</h3>
        <p v-if="current.direction.trim()">{{ current.direction }}</p>
        <h3 v-if="current.goal.trim()">Цель</h3>
        <p v-if="current.goal.trim()">{{ current.goal }}</p>
        <RouterLink to="/course">Пересмотреть ориентиры →</RouterLink>
      </template>
      <template v-if="principles.length">
        <h3>Мои принципы</h3>
        <ul>
          <li v-for="item in principles" :key="item.id">
            <strong v-if="item.title && item.title !== item.text">{{ item.title }}</strong>
            <p>{{ item.text }}</p>
          </li>
        </ul>
        <RouterLink to="/self-reminders#principle">Все принципы →</RouterLink>
      </template>
    </details>
    <button type="button" @click="visible = false">Пропустить</button>
  </section>
</template>

<style scoped>
.weekly-reading {
  margin-block: 16px;
  padding: 8px 12px;
  border-block: 1px solid var(--desk-rule);
  color: var(--desk-ink);
  overflow-wrap: anywhere;
}
summary,
a,
button {
  cursor: pointer;
  padding: 10px 8px;
  color: var(--desk-accent);
  border-radius: 8px;
  text-decoration: none;
}
summary {
  font: 400 20px/1.35 var(--desk-type);
}
a {
  display: inline-block;
}
button {
  border: 0;
  background: transparent;
  font: inherit;
}
:is(summary, a, button):is(:hover, :focus-visible) {
  background: var(--desk-wash);
}
h3 {
  margin: 16px 8px 4px;
  font: 400 18px var(--desk-type);
}
ul {
  padding-inline-start: 26px;
}
li + li {
  margin-top: 12px;
}
p {
  margin: 4px 8px;
  white-space: pre-line;
}
li p {
  margin-inline: 0;
}
@media (min-width: 600px) {
  .weekly-reading {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
  }
}
</style>
