<script setup lang="ts">
import { courseQuestions, type CourseText } from '@/model/course';
import { formatDate } from '@/services/dates';
defineProps<{ course: CourseText }>();
</script>
<template>
  <div class="course-reading">
    <template v-for="[key, label] in courseQuestions" :key="key">
      <section v-if="course[key]" :class="{ 'course-now': key === 'focus' || key === 'protect' }">
        <h3>{{ label }}</h3>
        <p>{{ course[key] }}</p>
      </section>
    </template>
    <section v-if="course.goal">
      <h3>Конкретная цель</h3>
      <p>{{ course.goal }}</p>
      <p v-if="course.criterion">{{ course.criterion }}</p>
    </section>
    <small v-if="course.reviewDate"
      >Вернуться к ориентирам {{ formatDate(course.reviewDate, { day: 'numeric', month: 'long', year: 'numeric' }) }}</small
    >
  </div>
</template>
<style scoped>
.course-reading {
  overflow-wrap: anywhere;
}
.course-reading section {
  margin: 20px 0;
}
.course-reading section:not(.course-now) + .course-now {
  border-top: 1px solid var(--line);
  padding-top: 18px;
}
.course-reading h3 {
  margin: 0 0 6px;
  font-size: 0.92rem;
  color: var(--brand-strong);
}
.course-reading p {
  white-space: pre-wrap;
  font-family: Georgia, serif;
  font-size: 1.16rem;
  line-height: 1.65;
  margin: 0 0 6px;
}
</style>
