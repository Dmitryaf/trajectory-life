<script setup lang="ts">
import { ref } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { deviceDiary } from '@/services/deviceDiary';
const props = defineProps<{ topic: string; title: string }>();
const auth = useAuthStore();
const key = ['trajectory:intro', deviceDiary ? 'device' : (auth.session?.user.id ?? 'local'), props.topic].join(':');
function firstVisit() {
  try {
    return !localStorage.getItem(key);
  } catch {
    return false;
  }
}
const expanded = ref(firstVisit());
function toggle(event: Event) {
  expanded.value = (event.target as HTMLDetailsElement).open;
  try {
    localStorage.setItem(key, 'seen');
  } catch {
    /* An unavailable preference never blocks reading. */
  }
}
</script>
<template>
  <details class="section-intro" :open="expanded" @toggle="toggle">
    <summary>{{ title }}</summary>
    <div><slot /></div>
  </details>
</template>
<style scoped>
.section-intro {
  margin-block: 8px 18px;
  line-height: 1.55;
  border-bottom: 1px solid var(--desk-rule);
}
summary {
  cursor: pointer;
  min-height: 44px;
  padding-block: 10px;
  font-weight: 650;
  color: var(--brand-strong);
}
summary:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
div {
  max-width: 64ch;
  padding: 0 12px 16px 16px;
  color: var(--text);
  border-inline-start: 2px solid var(--desk-accent);
  margin-bottom: 14px;
}
</style>
