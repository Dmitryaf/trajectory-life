<script setup lang="ts">
import { ref } from 'vue';
const questions = [
  'Что вы делали вечером?',
  'С кем разговаривали в тот день?',
  'На что ушло больше всего времени?',
  'Что хотелось отложить на завтра?',
  'Что вас рассмешило или расстроило?',
];
const index = ref(0);
</script>
<template>
  <details class="recall-question">
    <summary><span>Подсказать вопрос</span><span>Скрыть вопрос</span></summary>
    <p aria-live="polite">{{ questions[index] }}</p>
    <button type="button" @click="index = (index + 1) % questions.length">Другой вопрос</button>
  </details>
</template>
<style scoped>
summary,
button {
  color: var(--brand-strong);
  font-weight: 600;
  cursor: pointer;
  font-size: 14px;
  padding-block: 12px;
}
button {
  background: transparent;
  padding-inline: 0;
  border: 0;
  min-height: 44px;
}
p {
  margin: 0;
  color: var(--navy);
}
details[open] span:first-child,
details:not([open]) span:last-child {
  display: none;
}
</style>
