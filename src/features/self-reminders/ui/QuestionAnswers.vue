<script setup lang="ts">
import { computed, ref, nextTick } from 'vue';
import type { SelfReminder } from '@/model/selfReminder';
import { useAppStore } from '@/stores/app';
import { todayKey, formatDate } from '@/services/dates';
import QuickLine from '@/features/journal/ui/QuickLine.vue';
import { journalRecordPath } from '@/features/journal/journalFeed';
const props = defineProps<{ question: SelfReminder }>();
const store = useAppStore();
const writing = ref(false);
const history = ref<HTMLDetailsElement>();
async function saved() {
  writing.value = false;
  await nextTick();
  if (history.value) {
    history.value.open = true;
    history.value.querySelector('summary')?.focus({ preventScroll: true });
  }
}
const answers = computed(() =>
  store.lifeEvents
    .filter((item) => item.question?.id === props.question.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
);
</script>
<template>
  <section class="answers">
    <details v-if="answers.length" ref="history">
      <summary>Мои ответы · {{ answers.length }}</summary>
      <RouterLink v-for="item in answers" :key="item.id" :to="journalRecordPath('/events', item)">
        <time :datetime="item.date">{{ formatDate(item.date, { day: 'numeric', month: 'long', year: 'numeric' }) }}</time>
        <small v-if="item.question?.text !== question.text">{{ item.question?.text }}</small>
        {{ item.note || item.title }}
      </RouterLink>
    </details>
    <details v-if="!question.archived" :open="writing" @toggle="writing = ($event.target as HTMLDetailsElement).open">
      <summary>{{ writing ? 'Свернуть ответ' : answers.length ? 'Ответить ещё раз' : 'Ответить на вопрос' }}</summary>
      <QuickLine v-if="writing" :day="todayKey()" :question="{ id: question.id, text: question.text }" @saved="saved" />
    </details>
  </section>
</template>
<style scoped>
.answers {
  width: 100%;
  margin-block: 8px;
  border-block: 1px solid var(--desk-rule);
}
summary {
  cursor: pointer;
  color: var(--brand-strong);
  font-weight: 650;
  padding: 12px 0;
}
a {
  display: grid;
  gap: 4px;
  padding-block: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  border-block-start: 1px solid var(--line);
  color: var(--text);
  text-decoration: none;
}
a:hover {
  text-decoration: underline;
}
time,
small {
  font-size: 0.875rem;
  color: var(--muted);
}
</style>
