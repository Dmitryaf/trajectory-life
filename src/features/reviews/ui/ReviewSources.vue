<script setup lang="ts">
import { computed, ref, nextTick } from 'vue';
import { topicDays } from '@/features/analytics/topicDays';
import { addDays, formatDate, startOfWeek, endOfWeek } from '@/services/dates';
import { resultAreaOptions, type ResultRecord, type LifeEventRecord, type DailyEntry, type AppSettings } from '@/types';
import type { monthWeekReviews } from '../monthWeeks';
import PeriodReading from './PeriodReading.vue';
import { useAuthStore } from '@/stores/auth';
const props = defineProps<{
  start: string;
  end: string;
  period: 'week' | 'month';
  entries: DailyEntry[];
  results: ResultRecord[];
  events: LifeEventRecord[];
  customAreas: AppSettings['customLifeAreaOptions'];
  weeks?: ReturnType<typeof monthWeekReviews>;
}>();
const auth = useAuthStore();
const key = () => [props.period, props.start, auth.session?.user.id ?? 'local', window.history.state?.position].join(':');
const saved = takeBack(key());
const legacyTarget = [`#${props.period}-journal`, '#month-daily-notes'].includes(window.location.hash);
const filter = ref(saved?.filter ?? (props.period === 'week' || legacyTarget ? 'all' : ''));
const read = ref<HTMLElement>();
function close() {
  filter.value = '';
  const paper = document.getElementById(props.period + '-review');
  paper?.focus({ preventScroll: true });
  paper?.scrollIntoView?.({ block: 'center' });
}
const showAll = ref(false);
const topics = computed(() => topicDays(props.entries, props.results));
const areas = computed(() => {
  const counts = new Map<string, number>();
  for (const set of topics.value.values()) {
    for (const id of set) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  return Array.from(counts, ([id, count]) => ({
    id,
    count,
    label: [...resultAreaOptions, ...props.customAreas].find((a) => a.id === id)?.label ?? id,
  })).sort((a, b) => b.count - a.count);
});
const count = computed(() => props.results.length + props.events.length + props.entries.filter((x) => x.importantFact.trim()).length);
const dates = computed(
  () => new Set([...props.results, ...props.events, ...props.entries.filter((x) => x.importantFact.trim())].map((x) => x.date)),
);
const dayUnit = new Intl.PluralRules('ru');
function dayCount(n: number) {
  const unit = dayUnit.select(n);
  if (unit === 'one') {
    return n + ' день';
  }
  return n + (unit === 'few' ? ' дня' : ' дней');
}
const days = computed(() => Array.from({ length: 7 }, (_, i) => addDays(props.start, i)));
const intervals = computed(() => {
  const rows = [];
  for (let day = startOfWeek(props.start); day <= props.end; day = addDays(day, 7)) {
    const from = day < props.start ? props.start : day;
    const until = endOfWeek(day) > props.end ? props.end : endOfWeek(day);
    const week = props.weeks?.find((w) => w.review.weekStart === day);
    if (week || [...dates.value].some((d) => d >= from && d <= until)) {
      rows.push({ day, from, until, week });
    }
  }
  return rows;
});
const short = (day: string) => formatDate(day, { day: 'numeric', month: 'short' });
function matches(item: { date: string; area?: string; lifeAreas?: string[] }) {
  const f = filter.value;
  if (f.startsWith('area:')) {
    return item.area === f.slice(5) || item.lifeAreas?.includes(f.slice(5));
  }
  return f === 'all' || item.date === f || f === 'week:' + startOfWeek(item.date);
}
const selectedDays = computed(() =>
  props.entries.filter((e) => matches(e) && (e.importantFact.trim() || filter.value.startsWith('area:'))),
);
async function toggle(id: string) {
  if (props.period === 'week') {
    filter.value = filter.value === id ? 'all' : id;
  } else {
    filter.value = filter.value === id ? '' : id;
  }
  await nextTick();
  if (filter.value && read.value) {
    read.value.focus({ preventScroll: true });
    read.value.scrollIntoView?.({ block: 'start' });
  }
}
function remember(to: string) {
  if (typeof window.history.state?.position === 'number') {
    back = { key: key(), filter: filter.value, to };
  }
}
</script>
<script lang="ts">
let back: { key: string; filter: string; to: string } | null = null;
function takeBack(key: string) {
  const match = back?.key === key ? back : null;
  back = null;
  return match;
}
</script>
<template>
  <aside class="sources">
    <section v-if="period === 'week'">
      <h2>Дни недели</h2>
      <div class="dates" role="group" aria-label="Записи по дням">
        <button
          v-for="d in days"
          :key="d"
          :aria-label="formatDate(d, { weekday: 'long', day: 'numeric', month: 'long' })"
          :disabled="!dates.has(d)"
          :aria-pressed="filter === d"
          @click="toggle(d)"
        >
          <small>{{ formatDate(d, { weekday: 'short' }) }}</small
          >{{ Number(d.slice(-2)) }}<i />
        </button>
      </div>
    </section>
    <section v-else-if="areas.length">
      <h2>О чём я писал в этом месяце</h2>
      <div class="area-list">
        <button
          v-for="a in showAll ? areas : areas.slice(0, 4)"
          :key="a.id"
          :aria-pressed="filter === 'area:' + a.id"
          @click="toggle('area:' + a.id)"
        >
          <span>{{ a.label }}</span
          ><span class="meter"><i :style="{ width: (100 * a.count) / topics.size + '%' }" /></span><strong>{{ dayCount(a.count) }}</strong>
        </button>
      </div>
      <button v-if="areas.length > 4" class="more-areas" :aria-expanded="showAll" @click="showAll = !showAll">
        {{ showAll ? 'Свернуть' : 'Все области · ' + areas.length }} {{ showAll ? '−' : '＋' }}
      </button>
    </section>
    <button v-if="count && period === 'month'" class="view-all" :aria-expanded="filter === 'all'" @click="toggle('all')">
      {{ filter === 'all' ? 'Скрыть записи' : 'Все записи' }} <span>{{ count }}</span
      ><b>→</b>
    </button>
    <slot />
  </aside>
  <section v-if="period === 'month' && intervals.length" id="month-week-reviews" class="month-week-reviews">
    <h2>Недели месяца</h2>
    <template v-for="row in intervals" :key="row.day">
      <RouterLink v-if="row.week" class="excerpt" :to="'/week?week=' + row.week.anchor + '#week-review'"
        ><b>{{ short(row.day) }} — {{ short(row.week.review.coveredThrough || row.week.weekEnd) }} ↗</b
        ><span>{{ row.week.review.impression || row.week.fields[0]?.text }}</span></RouterLink
      >
      <button v-else class="view-all" @click="toggle('week:' + row.day)">
        {{ short(row.from) }} — {{ short(row.until) }} <b>Посмотреть записи →</b>
      </button>
    </template>
  </section>
  <section v-if="filter && (period === 'month' || count)" :id="period + '-journal'" ref="read" tabindex="-1" class="sources-read">
    <header>
      <h2>{{ filter.startsWith('area:') ? areas.find((a) => a.id === filter.slice(5))?.label : 'Записи' }}</h2>
      <button v-if="period === 'month'" class="view-all" @click="close()">Свернуть ↑</button>
      <button v-else-if="filter !== 'all'" class="view-all" @click="toggle('all')">Все дни недели</button>
    </header>
    <PeriodReading
      :key="filter"
      :entries="selectedDays"
      :results="results.filter(matches)"
      :events="events.filter(matches)"
      :custom-areas="customAreas"
      :restore="saved?.to ?? ''"
      @open="remember"
    />
  </section>
</template>
<style scoped>
.sources {
  border-inline-start: 1px solid var(--desk-rule);
  padding-left: 26px;
  min-width: 0;
}
.sources h2 {
  font-size: 23px;
  margin-bottom: 10px;
}
.dates {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  margin: 12px 0;
}
.dates button,
.view-all,
.area-list button {
  cursor: pointer;
  background: none;
  border: 0;
  color: var(--desk-ink);
  font: inherit;
  border-radius: 8px;
  min-height: 44px;
  padding: 0 4px;
}
.dates button {
  display: grid;
  place-items: center;
  gap: 4px;
  padding-block: 9px;
  font: 400 19px var(--desk-type);
}
.dates button small {
  font: 600 12px system-ui;
  text-transform: uppercase;
}
.dates button:disabled {
  opacity: 0.5;
  cursor: default;
}
.dates i {
  width: 5px;
  height: 5px;
  background: var(--desk-accent);
  border-radius: 50%;
}
.dates button:disabled i {
  visibility: hidden;
}
.sources .view-all,
.excerpt,
.sources :deep(.period-analysis-card__external > summary),
.sources-read .view-all {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
  color: var(--desk-accent);
  font-weight: 650;
  min-height: 46px;
  width: 100%;
  padding: 6px;
  border-radius: 7px;
  line-height: 1.35;
}
.sources :deep(.period-analysis-card__external > summary)::after {
  content: '＋';
  margin-left: auto;
}
.sources :deep(.period-analysis-card__external[open] > summary)::after {
  content: '−';
}
.sources :deep(.period-analysis-card__external > summary)::-webkit-details-marker {
  display: none;
}
.view-all b {
  margin-left: auto;
}
.sources > .view-all {
  border-block: 1px solid var(--desk-rule);
  border-radius: 0;
}
.view-all span {
  color: var(--muted);
  font-size: 14px;
}
:is(button:enabled, .excerpt, summary):is(:hover, :focus-visible),
.sources [aria-pressed='true'] {
  background-color: var(--desk-wash);
}
.area-list {
  margin-bottom: 12px;
}
.area-list button {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 32% 64px;
  gap: 10px;
  width: 100%;
  align-items: center;
  text-align: left;
  font-size: 14px;
}
.area-list strong {
  text-align: right;
  font-size: 13px;
  font-weight: 600;
}
.meter {
  height: 6px;
  border-radius: 6px;
  background: var(--desk-wash);
}
.meter i {
  display: block;
  height: 100%;
  background: var(--desk-accent);
  border-radius: 6px;
}
.area-list button:nth-child(even) i {
  background: var(--desk-gilt);
}
.excerpt {
  display: block;
  text-decoration: none;
  padding: 10px 6px;
}
.excerpt span {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font: 400 16px/1.45 var(--desk-type);
  color: var(--desk-ink);
  margin-top: 4px;
}
.sources-read {
  grid-column: 1/-1;
  scroll-margin: 20px;
  outline-offset: 3px;
}
.sources-read header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.sources-read .view-all {
  width: auto;
}
#month-week-reviews {
  grid-column: 1/-1;
  border-top: 1px solid var(--desk-rule);
  padding-top: 18px;
}
#month-week-reviews h2 {
  margin-bottom: 10px;
  font-size: 23px;
}
#month-week-reviews .excerpt,
#month-week-reviews .view-all {
  display: grid;
  grid-template-columns: 162px 1fr;
  gap: 14px;
  align-items: baseline;
  width: 100%;
  border-radius: 0;
  text-align: left;
  border-bottom: 1px solid var(--desk-rule);
  font-size: 14px;
  color: var(--desk-accent);
}
#month-week-reviews .excerpt:last-child,
#month-week-reviews .view-all:last-child {
  border: 0;
}
#month-week-reviews .excerpt span {
  margin: 0;
}
#month-week-reviews .view-all b {
  margin-left: 0;
  color: var(--muted);
  font-weight: 500;
}
.sources .more-areas {
  display: block;
  color: var(--desk-accent);
  padding: 8px;
  min-height: 44px;
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
}
.sources .more-areas:hover {
  background: var(--desk-wash);
}
@media (max-width: 600px) {
  #month-week-reviews .excerpt,
  #month-week-reviews .view-all {
    grid-template-columns: 1fr;
    gap: 4px;
    padding-block: 12px;
  }
}
@media (max-width: 380px) {
  .review-desk .dates button {
    padding-inline: 1px;
  }
}
@media (max-width: 850px) {
  .sources {
    border: 0;
    border-top: 1px solid var(--desk-rule);
    padding: 18px 0 0;
  }
}
.sources h2,
.sources-read h2,
.month-week-reviews h2 {
  font: 400 23px/1.22 var(--desk-type);
  letter-spacing: -0.02em;
  color: var(--desk-ink);
  margin: 0 0 10px;
}
</style>
