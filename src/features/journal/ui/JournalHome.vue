<script lang="ts">
// Restore the search only when Back returns to the original journal navigation entry.
// Private search text stays in memory and never goes into URLs or browser storage.
let previousSearch:
  | {
      from: string;
      until: string;
      expanded: boolean;
      favorites: boolean;
      position: number;
      owner: string;
      text: string;
      category: string;
      area: string;
      page: number;
      key: string;
    }
  | undefined;
let calendarSearch: typeof previousSearch;
function takePreviousSearch(calendar: boolean) {
  const search = calendar ? calendarSearch : previousSearch;
  if (calendar) {
    calendarSearch = undefined;
  } else {
    previousSearch = undefined;
  }
  return search;
}
</script>

<script setup lang="ts">
import SectionIntro from '@/features/first-use/ui/SectionIntro.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { lifeAreaOptions } from '@/types';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import { formatDate, todayKey } from '@/services/dates';
import { validDate } from '@/model/normalization';
import { RouterLink, useRoute } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import HistoryTabs from './HistoryTabs.vue';
import JournalRow from './JournalRow.vue';
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import { journalFeed, journalItemDate, journalPreview, journalTypes } from '../journalFeed';
import { useArchiveList } from '../useArchiveList';
import ArchivePagination from './ArchivePagination.vue';

const props = defineProps<{ month?: string; week?: string }>();
const store = useAppStore();
const auth = useAuthStore();
const owner = auth.session?.user.id ?? 'local';
const position = window.history.state?.position;
const chart = window.history.state?.diaryChart;
const chartState = chart?.owner === owner ? { diaryChart: chart } : undefined;
const route = useRoute();
const area = ref('all');
const favorites = ref(route?.query.favorites === '1');
const expanded = ref(false);
const reviews = ref<HTMLDetailsElement>();
function closeReviews() {
  if (reviews.value?.open) {
    reviews.value.open = false;
    reviews.value.querySelector('summary')?.focus();
  }
}
function closeOutside(event: Event) {
  if (reviews.value?.open && event.target instanceof Node && !reviews.value.contains(event.target)) {
    reviews.value.open = false;
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeOutside);
  document.removeEventListener('focusin', closeOutside);
});
const initialKind = typeof route?.query.kind === 'string' ? route.query.kind : 'all';
const areas = computed(() => [...lifeAreaOptions, ...store.settings.customLifeAreaOptions]);
const entries = computed(() => {
  const labels = new Map(areas.value.map((option) => [option.id, option.label]));
  return journalFeed(store, route?.query.days === 'all' || favorites.value)
    .filter((item) => !favorites.value || store.settings.journalFavorites[item.key])
    .filter((item) => !props.month || item.date.startsWith(props.month + '-'))
    .filter((item) => area.value === 'all' || item.areas?.includes(area.value))
    .map((item) => ({
      ...item,
      areaText:
        item.areas
          ?.map((id) => labels.get(id))
          .filter(Boolean)
          .join(' · ') ?? '',
    }));
});
const {
  dateFrom: from,
  dateTo: until,
  filterText,
  filterCategory,
  currentPage,
  pageCount,
  filteredItems,
  visibleItems,
} = useArchiveList(entries, {
  initialDateFrom: validDate(route?.query.from),
  initialDateTo: validDate(route?.query.to),
  getSearchText: (item) => `${item.title}\n${item.text}\n${item.areaText}`,
  getCategory: (item, filter) => (filter === 'reviews' && (item.type === 'week' || item.type === 'month') ? 'reviews' : item.type),
});
if (initialKind === 'reviews' || journalTypes.some(({ id }) => id === initialKind)) {
  filterCategory.value = initialKind;
}
watch([() => props.month, favorites], () => {
  currentPage.value = 1;
});
const anchor = computed(() => (props.month ? props.month + '-01' : from.value || until.value));
const weekAnchor = computed(() => props.week || (props.month === todayKey().slice(0, 7) ? '' : anchor.value));
const dateFilter = computed(() => Boolean(from.value || until.value));
const reversed = computed(() => Boolean(from.value && until.value && from.value > until.value));
const periodLabel = computed(() => {
  const day = (date: string) => formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' });
  if (!from.value) {
    return until.value ? 'По ' + day(until.value) : '';
  }
  if (!until.value) {
    return 'С ' + day(from.value);
  }
  if (from.value === until.value) {
    return day(from.value);
  }
  if (from.value.slice(0, 7) === until.value.slice(0, 7)) {
    return Number(from.value.slice(-2)) + '–' + day(until.value);
  }
  const start =
    from.value.slice(0, 4) === until.value.slice(0, 4) ? formatDate(from.value, { day: 'numeric', month: 'short' }) : day(from.value);
  return start + ' – ' + day(until.value);
});
function clearPeriod() {
  from.value = '';
  until.value = '';
  currentPage.value = 1;
}
const filtered = computed(() =>
  Boolean(favorites.value || dateFilter.value || area.value !== 'all' || filterText.value.trim() || filterCategory.value !== 'all'),
);
const previews = computed(() => visibleItems.value.map((item) => ({ ...journalPreview(item, filterText.value), areaText: item.areaText })));
const results = ref<HTMLUListElement>();
const saved = takePreviousSearch(Boolean(props.month));
if (saved?.owner === owner && saved.position === position) {
  filterText.value = saved.text;
  filterCategory.value = saved.category;
  area.value = saved.area;
  expanded.value = saved.expanded;
  favorites.value = saved.favorites;
  from.value = saved.from;
  until.value = saved.until;
  void nextTick(() => (currentPage.value = Math.min(saved.page, pageCount.value)));
  onMounted(() =>
    requestAnimationFrame(() => {
      const source = Array.from(results.value?.querySelectorAll('a') ?? []).find((link) => link.dataset.key === saved.key);
      if (!source && ['week', 'month', 'calendar'].includes(saved.key)) {
        if (saved.key !== 'calendar' && reviews.value) {
          reviews.value.open = true;
        }
        document.querySelector<HTMLElement>('.diary-periods [data-period="' + saved.key + '"]')?.focus();
      }
      if (!source && !['week', 'month', 'calendar'].includes(saved.key)) {
        document.querySelector<HTMLInputElement>('.feed-search input')?.focus({ preventScroll: true });
      }
      source?.focus({ preventScroll: true });
      source?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }),
  );
}

function rememberSearch(key: string) {
  if (typeof position === 'number') {
    const search = {
      owner,
      expanded: expanded.value,
      favorites: favorites.value,
      position,
      text: filterText.value,
      category: filterCategory.value,
      area: area.value,
      from: from.value,
      until: until.value,
      page: currentPage.value,
      key,
    };
    if (props.month) {
      calendarSearch = search;
    } else {
      previousSearch = search;
    }
  }
}

function excerpt(text: string) {
  const query = filterText.value.trim().toLocaleLowerCase('ru-RU');
  const match = query ? text.toLocaleLowerCase('ru-RU').indexOf(query) : 0;
  const start = Math.max(0, match - 40);
  const end = start + 150;
  return `${start ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}
</script>

<template>
  <PageShell class="page--journal">
    <slot name="heading"><CabinHeading title="Моя история" compact /></slot>
    <HistoryTabs :chart-state="chartState" />
    <nav class="diary-periods" aria-label="Периоды дневника">
      <RouterLink v-if="month" to="/more">Все записи</RouterLink>
      <RouterLink
        v-else
        data-period="calendar"
        :to="{ path: '/trends', state: chartState, query: { month: (anchor || todayKey()).slice(0, 7) } }"
        @click="rememberSearch('calendar')"
        >Календарь</RouterLink
      >
      <details ref="reviews" @keydown.esc="closeReviews">
        <summary>Обзоры</summary>
        <div class="review-list">
          <RouterLink
            data-period="week"
            :to="weekAnchor ? { path: '/week', query: { week: weekAnchor } } : '/week'"
            @click="rememberSearch('week')"
            >Обзор недели<UiIcon name="arrow-right"
          /></RouterLink>
          <RouterLink
            data-period="month"
            :to="anchor ? { path: '/month', query: { month: anchor } } : '/month'"
            @click="rememberSearch('month')"
            >Обзор месяца<UiIcon name="arrow-right"
          /></RouterLink>
        </div>
      </details>
    </nav>
    <slot name="calendar" />
    <section class="journal-feed" aria-labelledby="journal-feed-title">
      <h2 id="journal-feed-title" class="visually-hidden">
        {{ favorites ? 'Избранное' : filtered ? 'Найденные записи' : month ? 'Записи месяца' : 'Последние записи' }}
      </h2>
      <div class="feed-search">
        <label
          ><input
            v-model="filterText"
            :aria-label="month ? 'Поиск за выбранный месяц' : 'Поиск по всем записям'"
            type="search"
            :placeholder="month ? 'Найти за этот месяц…' : 'Найти запись…'"
        /></label>
        <button type="button" aria-controls="feed-options" :aria-expanded="expanded" @click="expanded = !expanded">
          Фильтры{{ area !== 'all' || filterCategory !== 'all' ? ' · выбраны' : '' }}
        </button>
        <button v-if="!month" type="button" :aria-pressed="favorites" @click="favorites = !favorites">Избранное</button>
      </div>
      <SectionIntro v-if="!month && !filtered && !expanded && !entries.length" topic="history" title="Чем вы жили несколько месяцев назад?"
        >Найдите запись по паре слов. Нажмите на закладку рядом с ней, чтобы добавить в избранное. В календаре можно перечитать месяц, найти
        обзоры и посмотреть, как за год менялись ориентиры. В «Наблюдениях» можно сравнить сон, энергию и темы записей.</SectionIntro
      >
      <div v-show="expanded" id="feed-options">
        <div class="journal-filters">
          <label
            >Тип записи<select v-model="filterCategory">
              <option value="all">Все записи</option>
              <option value="reviews">Обзоры</option>
              <option v-for="type in journalTypes" :key="type.id" :value="type.id">
                {{ type.label }}
              </option>
            </select></label
          >
          <label
            >Область<select v-model="area" @change="currentPage = 1">
              <option value="all">Все области</option>
              <option v-for="option in areas" :key="option.id" :value="option.id">{{ option.label }}</option>
            </select></label
          >
        </div>
        <div v-if="!month" class="journal-period">
          <div>
            <label>С даты<DateInput v-model="from" /></label>
            <label>По дату<DateInput v-model="until" /></label>
          </div>
        </div>
      </div>
      <div v-if="dateFilter && !month" class="selected-period">
        <button type="button" :aria-label="'Сбросить даты · ' + periodLabel" @click="clearPeriod">
          {{ periodLabel }} <span aria-hidden="true">×</span>
        </button>
        <RouterLink v-if="from && from === until" :to="{ path: '/today', query: { date: from } }">Открыть день →</RouterLink>
      </div>
      <p v-if="reversed" role="alert">Начало периода должно быть раньше окончания или в тот же день.</p>
      <p v-else-if="filtered" role="status" class="journal-meta">Найдено записей: {{ filteredItems.length }}</p>
      <template v-if="!month || filtered">
        <ul v-if="previews.length" ref="results">
          <li v-for="(item, index) in previews" :key="item.key">
            <h3 v-if="index === 0 || previews[index - 1]?.date !== item.date" class="entry-day">
              <RouterLink :to="{ path: '/today', query: { date: item.date } }">{{
                formatDate(item.date, { day: 'numeric', month: 'long', year: 'numeric' })
              }}</RouterLink>
            </h3>
            <JournalRow
              :entry-key="item.key"
              :label="journalItemDate(item) + ' · ' + item.label + ' · ' + (item.title || item.text).slice(0, 40)"
            >
              <RouterLink class="journal-entry-link" :data-key="item.key" :to="item.to" @click="rememberSearch(item.key)">
                <div>
                  <small
                    >{{ item.label }}
                    <time v-if="item.coveredThrough || item.type === 'month'" :datetime="item.date">{{
                      journalItemDate(item)
                    }}</time></small
                  >
                  <strong>{{ excerpt(item.title || item.areaText) }}</strong>
                  <small v-if="item.title && item.areaText">{{ item.areaText }}</small>
                  <p v-if="item.text && item.text !== item.title">{{ excerpt(item.text) }}</p>
                </div>
              </RouterLink>
            </JournalRow>
          </li>
        </ul>
        <p v-else-if="favorites && !reversed && !filterText && filterCategory === 'all' && area === 'all'">
          Здесь пока нет избранных записей. Нажмите на закладку рядом с записью, чтобы сохранить её в избранном.
        </p>
        <p v-else-if="!reversed">
          {{
            filtered
              ? 'Попробуйте другую фразу или измените фильтры.'
              : 'Здесь можно перечитать заметки, мысли и итоги, увидеть изменения ориентиров и найти запись по паре слов.'
          }}
        </p>
        <ArchivePagination v-model:page="currentPage" :page-count="pageCount" context-label="истории" />
      </template>
    </section>
    <slot v-if="!filtered" />
  </PageShell>
</template>

<style scoped src="./JournalHome.css"></style>
