<script lang="ts">
// Restore the search only when Back returns to the original journal navigation entry.
// Private search text stays in memory and never goes into URLs or browser storage.
let previousSearch:
  | {
      from: string;
      until: string;
      expanded: boolean;
      position: number;
      owner: string;
      text: string;
      category: string;
      area: string;
      page: number;
      key: string;
    }
  | undefined;
function takePreviousSearch() {
  const search = previousSearch;
  previousSearch = undefined;
  return search;
}
</script>

<script setup lang="ts">
import SectionIntro from '@/features/first-use/ui/SectionIntro.vue';
import { computed, nextTick, onMounted, ref } from 'vue';
import { lifeAreaOptions } from '@/types';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import { formatDate } from '@/services/dates';
import { validDate } from '@/model/normalization';
import { RouterLink, useRoute } from 'vue-router';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import HistoryTabs from './HistoryTabs.vue';
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import { journalFeed, journalItemDate, journalPreview, journalTypes } from '../journalFeed';
import { useArchiveList } from '../useArchiveList';
import ArchivePagination from './ArchivePagination.vue';

const store = useAppStore();
const auth = useAuthStore();
const owner = auth.session?.user.id ?? 'local';
const position = window.history.state?.position;
const route = useRoute();
const area = ref('all');
const expanded = ref(Boolean(validDate(route?.query.from) || validDate(route?.query.to)));
const basic = [
  ['all', 'Все'],
  ['result', 'Итоги'],
  ['thought', 'Мысли'],
  ['event', 'События'],
  ['reviews', 'Обзоры'],
] as const;
const initialKind = typeof route?.query.kind === 'string' ? route.query.kind : 'all';
const areas = computed(() => [...lifeAreaOptions, ...store.settings.customLifeAreaOptions]);
const entries = computed(() => {
  const labels = new Map(areas.value.map((option) => [option.id, option.label]));
  return journalFeed(store)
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
if (basic.some(([id]) => id === initialKind)) {
  filterCategory.value = initialKind;
}
const dateFilter = computed(() => Boolean(from.value || until.value));
const reversed = computed(() => Boolean(from.value && until.value && from.value > until.value));
function clearPeriod() {
  from.value = '';
  until.value = '';
  currentPage.value = 1;
}
const filtered = computed(() =>
  Boolean(dateFilter.value || area.value !== 'all' || filterText.value.trim() || filterCategory.value !== 'all'),
);
const previews = computed(() => visibleItems.value.map((item) => ({ ...journalPreview(item, filterText.value), areaText: item.areaText })));
const results = ref<HTMLUListElement>();
const saved = takePreviousSearch();
if (saved?.owner === owner && saved.position === position) {
  filterText.value = saved.text;
  filterCategory.value = saved.category;
  area.value = saved.area;
  expanded.value = saved.expanded;
  from.value = saved.from;
  until.value = saved.until;
  void nextTick(() => (currentPage.value = Math.min(saved.page, pageCount.value)));
  onMounted(() =>
    requestAnimationFrame(() => {
      const source = Array.from(results.value?.querySelectorAll('a') ?? []).find((link) => link.dataset.key === saved.key);
      source?.focus({ preventScroll: true });
      source?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }),
  );
}

function rememberSearch(key: string) {
  if (typeof position === 'number') {
    previousSearch = {
      owner,
      expanded: expanded.value,
      position,
      text: filterText.value,
      category: filterCategory.value,
      area: area.value,
      from: from.value,
      until: until.value,
      page: currentPage.value,
      key,
    };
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
    <CabinHeading title="Моя история" compact />
    <HistoryTabs />
    <section class="journal-feed" aria-labelledby="journal-feed-title">
      <h2 id="journal-feed-title">{{ filtered ? 'Найденные записи' : 'Последние записи' }}</h2>
      <div class="feed-search">
        <label><input v-model="filterText" aria-label="Поиск по всем записям" type="search" placeholder="Найти запись…" /></label>
        <button type="button" aria-controls="feed-options" :aria-expanded="expanded" @click="expanded = !expanded">
          Фильтры{{ area !== 'all' || dateFilter ? ' · выбраны' : '' }}
        </button>
      </div>
      <div class="feed-types" role="group" aria-label="Показать записи">
        <button v-for="[id, label] in basic" :key="id" type="button" :aria-pressed="filterCategory === id" @click="filterCategory = id">
          {{ label }}
        </button>
      </div>
      <SectionIntro v-if="!filtered && !expanded" topic="history" title="Чем вы жили несколько месяцев назад?"
        >Найдите запись по паре слов или выберите месяц. В «Наблюдениях» можно сравнить сон, энергию и темы записей за разные
        периоды.</SectionIntro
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
        <div class="journal-period">
          <div>
            <label>С даты<DateInput v-model="from" /></label>
            <label>По дату<DateInput v-model="until" /></label>
            <button v-if="dateFilter" type="button" @click="clearPeriod">Все даты</button>
            <RouterLink v-if="from && !reversed" :to="{ path: '/today', query: { date: from } }">Открыть первый день</RouterLink>
          </div>
        </div>
      </div>
      <p v-if="reversed" role="alert">Начало периода должно быть раньше окончания или в тот же день.</p>
      <p v-else-if="filtered" role="status" class="journal-meta">Найдено записей: {{ filteredItems.length }}</p>
      <ul v-if="previews.length" ref="results">
        <li v-for="(item, index) in previews" :key="item.key">
          <h3 v-if="index === 0 || previews[index - 1]?.date !== item.date" class="entry-day">
            <RouterLink :to="{ path: '/today', query: { date: item.date } }">{{
              formatDate(item.date, { day: 'numeric', month: 'long', year: 'numeric' })
            }}</RouterLink>
          </h3>
          <RouterLink class="journal-entry-link" :data-key="item.key" :to="item.to" @click="rememberSearch(item.key)">
            <div>
              <small
                >{{ item.label }}
                <time v-if="item.coveredThrough || item.type === 'month'" :datetime="item.date">{{ journalItemDate(item) }}</time></small
              >
              <strong>{{ excerpt(item.title || item.areaText) }}</strong>
              <small v-if="item.title && item.areaText">{{ item.areaText }}</small>
              <p v-if="item.text && item.text !== item.title">{{ excerpt(item.text) }}</p>
            </div>
            <UiIcon name="arrow-right" />
          </RouterLink>
        </li>
      </ul>
      <p v-else-if="!reversed">
        {{
          filtered
            ? 'Попробуйте другую фразу или измените фильтры.'
            : 'Здесь можно перечитать заметки, мысли и итоги, увидеть изменения ориентиров и найти запись по паре слов.'
        }}
      </p>
      <ArchivePagination v-model:page="currentPage" :page-count="pageCount" context-label="истории" />
    </section>
    <RouterLink to="/settings" class="journal-settings-card"><UiIcon name="settings" />Настройки</RouterLink>
  </PageShell>
</template>

<style scoped src="./JournalHome.css"></style>
