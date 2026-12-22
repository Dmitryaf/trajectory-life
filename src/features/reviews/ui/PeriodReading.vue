<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { journalFeed } from '@/features/journal/journalFeed';
import { formatDate } from '@/services/dates';
import { resultAreaOptions, type DailyEntry, type AppSettings, type LifeEventRecord, type ResultRecord } from '@/types';
import ClampedText from '@/shared/ui/content/ClampedText.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';

const props = defineProps<{
  entries?: DailyEntry[];
  results: ResultRecord[];
  events: LifeEventRecord[];
  customAreas: AppSettings['customLifeAreaOptions'];
  restore: string;
}>();
defineEmits<{ open: [to: string] }>();
const areas = computed(() => new Map([...resultAreaOptions, ...props.customAreas].map((option) => [option.id, option.label])));
const days = computed(() => {
  const items = journalFeed({
    results: props.results,
    lifeEvents: props.events,
    dailyEntries: props.entries ?? [],
    weeklyReviews: [],
    monthlyReviews: [],
    settings: { experimentHistory: [] },
  })
    .filter((item) => item.type !== 'sleep')
    .reverse();
  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const group = groups.get(item.date);
    if (group) {
      group.push(item);
    } else {
      groups.set(item.date, [item]);
    }
  }
  return groups;
});
const list = ref<HTMLElement>();
onMounted(() => {
  if (!props.restore) {
    return;
  }
  requestAnimationFrame(() => {
    const source = Array.from(list.value?.querySelectorAll('a') ?? []).find((link) => link.dataset.source === props.restore);
    source?.focus({ preventScroll: true });
    source?.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
});
</script>

<template>
  <div ref="list" class="period-reading">
    <article v-for="[date, items] in days" :key="date">
      <h3>
        <time :datetime="date">{{ formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' }) }}</time>
      </h3>
      <div v-for="item in items" :key="item.key" class="entry" :class="{ thought: item.type === 'thought' }">
        <RouterLink :to="item.to" :data-source="item.to" @click="$emit('open', item.to)">
          <span v-if="item.areas?.length" class="visually-hidden">Открыть запись </span
          ><span>{{ item.areas?.length ? item.areas.map((area) => areas.get(area) ?? area).join(' · ') : 'Открыть запись' }}</span>
          <UiIcon name="arrow-right" />
        </RouterLink>
        <strong v-if="item.text && item.text !== item.title">{{ item.title }}</strong>
        <ClampedText v-if="item.text || item.title" :text="item.text || item.title" :content-id="'reading-' + item.key" />
      </div>
    </article>
  </div>
</template>

<style scoped>
.period-reading {
  background: var(--desk-sheet);
  color: var(--desk-ink);
  padding: 0 clamp(16px, 4vw, 48px);
  border-block: 1px solid var(--desk-rule);
  overflow-wrap: anywhere;
}
article {
  max-width: 68ch;
  margin-inline: auto;
  padding-block: 24px;
}
article + article {
  border-top: 1px solid var(--desk-rule);
}
h3 {
  font: 400 clamp(22px, 3vw, 30px)/1.2 var(--desk-type);
  color: var(--desk-accent);
  margin: 0 0 8px;
}
h3::first-letter {
  text-transform: uppercase;
}
.entry + .entry {
  border-top: 1px solid var(--desk-rule);
  padding-top: 8px;
  margin-top: 16px;
}
.thought {
  padding-left: 16px;
  border-inline-start: 2px solid var(--desk-gilt);
}
a {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
  color: var(--desk-leaf);
  font-size: 14px;
  font-weight: 650;
  text-decoration: none;
}
a span {
  color: var(--muted);
  font-weight: 400;
}
a:is(:hover, :focus-visible) {
  background: var(--desk-wash);
}
strong {
  display: block;
  margin-bottom: 4px;
}
.entry :deep(p) {
  white-space: pre-wrap;
  font: 400 18px/1.6 var(--desk-type);
  margin: 0;
}
.entry :deep(button) {
  min-height: 44px;
  font-size: 14px;
}
</style>
