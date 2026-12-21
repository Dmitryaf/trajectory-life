<script setup lang="ts">
import SectionIntro from '@/features/first-use/ui/SectionIntro.vue';
import { computed, ref } from 'vue';
import { RouterLink, useRouter, useRoute } from 'vue-router';
import PageShell from '@/shared/ui/layout/PageShell.vue';
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import SurfaceCard from '@/shared/ui/layout/SurfaceCard.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import DateInput from '@/shared/ui/forms/DateInput.vue';
import { useAppStore } from '@/stores/app';
import { courseQuestions, courseAt, courseHeadline, courseDescription, initialCourse } from '@/model/course';
import { addDays, formatDate, todayKey } from '@/services/dates';
import { editorDraftKey } from '@/model/editorDraft';
import { notifySaved } from '@/services/notifications';
import DirectionTabs from './DirectionTabs.vue';
import CourseEditor from './CourseEditor.vue';
import CourseReading from './CourseReading.vue';
const store = useAppStore();
const route = useRoute();
const router = useRouter();
const today = todayKey();
const day = String(route.query.date || '');
const date = ref(/^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today && Number.isFinite(Date.parse(day)) ? day : today);
const selected = computed(() =>
  route.query.version
    ? store.courses.find((v) => v.id === route.query.version)
    : courseAt(store.courses, route.query.date ? date.value : todayKey()),
);
const historical = computed(() => Boolean(route.query.version || route.query.date));
const current = computed(() => selected.value || (!historical.value ? initialCourse(store.settings) : null));
const editing = ref<'revise' | 'correct' | 'focus' | null>(null);
const history = computed(() =>
  store.courses
    .map((v, i) => ({ v, heading: courseHeadline(v, store.courses[i - 1]), description: courseDescription(v, store.courses[i - 1]) }))
    .reverse(),
);
const period = computed(() => {
  const start = selected.value?.date;
  if (!start) {
    return null;
  }
  const next = store.courses.find((item) => item.date > start);
  // Diary entries are dated by day, so revisions on the same day share its records.
  return { from: start, to: next ? addDays(next.date, -1) : todayKey() };
});
const historyOpen = computed(() => route.query.history === 'all');
const years = computed(() => [...new Set(history.value.map((item) => item.v.date.slice(0, 4)))]);
const year = computed(() => years.value.find((y) => y === route.query.year));
const filtered = computed(() => (year.value ? history.value.filter((row) => row.v.date.startsWith(year.value!)) : history.value));
const differences = computed(() => {
  const version = selected.value;
  if (!version) {
    return [];
  }
  const previous = store.courses[store.courses.findIndex((item) => item.id === version.id) - 1];
  if (!previous) {
    return [];
  }
  const fields = [
    ...courseQuestions,
    ['goal', 'Цель'],
    ['criterion', 'Как пойму, что получилось'],
    ['reviewDate', 'Когда пересмотреть'],
  ] as const;
  return fields
    .filter(([key]) => previous[key] !== version[key])
    .map(([key, label]) => ({ label, old: previous[key], current: version[key] }));
});
const historyPage = computed(() =>
  Math.min(Math.max(1, Math.floor(Number(route.query.page) || 1)), Math.max(1, Math.ceil(filtered.value.length / 8))),
);
const shown = computed(() =>
  historyOpen.value ? filtered.value.slice((historyPage.value - 1) * 8, historyPage.value * 8) : history.value.slice(0, 3),
);
const dateLabel = (d: string) => formatDate(d, { day: 'numeric', month: 'long', year: 'numeric' });
const hasDraft = computed(() => Boolean(store.editorDraftByKey(editorDraftKey('course:revise'))));
function close(saved: boolean) {
  editing.value = null;
  if (!route.query.date) {
    date.value = todayKey();
  }
  if (saved) {
    notifySaved('Ориентиры сохранены');
  }
}
</script>
<template>
  <PageShell class="course-page">
    <CabinHeading title="Мои ориентиры" :date="date" :summary="historical ? 'Из истории изменений' : 'Направление и то, что сейчас важно'">
      <RouterLink v-if="historical" class="course-back" to="/course">К текущим ориентирам</RouterLink>
      <RouterLink v-else class="course-back" to="/today">Сегодня</RouterLink>
    </CabinHeading>
    <DirectionTabs />
    <SectionIntro v-if="!editing && !historical && !historyOpen" topic="course" title="Как я хочу жить?">
      Каким человеком я хочу быть? Что сейчас требует моего внимания? Чем я не готов ради этого жертвовать? Запишите свои ответы. Позже
      можно сравнить, что вы считали важным и на что в действительности уходило время.
    </SectionIntro>
    <SurfaceCard v-if="!historyOpen" kind="review" class="course-paper">
      <CourseEditor
        v-if="editing"
        :previous="selected ?? null"
        :focus-only="editing === 'focus'"
        :correct="editing === 'correct'"
        @close="close"
      />
      <template v-else>
        <template v-if="current && (selected || current.goal)">
          <h2>{{ selected ? dateLabel(selected.date) : 'Моя цель' }}</h2>
          <CourseReading :course="current" />
          <details v-if="historical && differences.length" class="compare-course">
            <summary>Что изменилось</summary>
            <section v-for="field in differences" :key="field.label">
              <h3>{{ field.label }}</h3>
              <div>
                <p><strong>Было</strong>{{ field.old || 'Не указано' }}</p>
                <p><strong>Стало</strong>{{ field.current || 'Не указано' }}</p>
              </div>
            </section>
          </details>
          <RouterLink v-if="historical && period" :to="{ path: '/more', query: period }">Записи за этот период</RouterLink>
          <p v-if="selected?.closedGoal">
            {{
              selected.closedGoal.outcome === 'achieved'
                ? 'Цель достигнута'
                : selected.closedGoal.outcome === 'stopped'
                  ? 'Отказ от цели'
                  : 'Прежняя цель'
            }}
            · {{ selected.closedGoal.title }}
          </p>
          <blockquote v-if="selected?.reason">{{ selected.reason }}</blockquote>
        </template>
        <template v-else-if="!historical"
          ><h2>Как я хочу жить?</h2>
          <p>Здесь можно описать, что для вас важно сейчас и что хочется сохранить. Начните с одной мысли.</p></template
        >
        <p v-else>На эту дату ориентиры не записаны.</p>
        <div class="course-actions">
          <ActionButton v-if="!historical && selected && !hasDraft" @click="editing = 'focus'">Изменить текущий фокус</ActionButton>
          <ActionButton v-if="!historical" :variant="selected && !hasDraft ? 'secondary' : 'primary'" @click="editing = 'revise'">{{
            hasDraft ? 'Продолжить черновик' : selected || current?.goal ? 'Пересмотреть ориентиры' : 'Записать ориентиры'
          }}</ActionButton>
          <ActionButton v-if="selected" variant="secondary" @click="editing = 'correct'">Исправить текст</ActionButton>
        </div>
      </template>
    </SurfaceCard>
    <SurfaceCard v-if="store.courses.length && !editing" class="course-paper">
      <h2>История изменений</h2>
      <RouterLink v-if="historyOpen" to="/course">К моим ориентирам</RouterLink>
      <label for="course-on">Ориентиры на дату</label>
      <DateInput
        id="course-on"
        :model-value="date"
        :max="todayKey()"
        @update:model-value="(v) => v && router.replace({ path: '/course', query: { date: v } })"
      />
      <label v-if="historyOpen && years.length > 1"
        >Год
        <select
          :value="year || ''"
          @change="router.replace({ query: { history: 'all', year: ($event.target as HTMLSelectElement).value || undefined } })"
        >
          <option value="">Все годы</option>
          <option v-for="y in years" :key="y">{{ y }}</option>
        </select></label
      >
      <template v-for="(row, i) in shown" :key="row.v.id">
        <h3 v-if="historyOpen && row.v.date.slice(0, 7) !== shown[i - 1]?.v.date.slice(0, 7)">
          {{ formatDate(row.v.date, { month: 'long', year: 'numeric' }) }}
        </h3>
        <RouterLink class="course-line" :to="{ path: '/course', query: { version: row.v.id, date: row.v.date } }">
          <time :datetime="row.v.createdAt"
            >{{ dateLabel(row.v.date) }} ·
            {{ new Date(row.v.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) }}</time
          >
          <strong>{{ row.heading }}</strong
          ><span>{{ row.description }}</span>
        </RouterLink>
      </template>
      <nav class="history-paging" aria-label="Страницы истории изменений">
        <RouterLink v-if="!historyOpen && history.length > 3" to="/course?history=all">Вся история →</RouterLink>
        <template v-if="historyOpen">
          <RouterLink v-if="historyPage > 1" :to="{ query: { history: 'all', year, page: historyPage - 1 } }">← Новее</RouterLink>
          <span>{{ historyPage }} из {{ Math.ceil(filtered.length / 8) }}</span>
          <RouterLink v-if="historyPage * 8 < filtered.length" :to="{ query: { history: 'all', year, page: historyPage + 1 } }"
            >Раньше →</RouterLink
          >
        </template>
      </nav>
    </SurfaceCard>
  </PageShell>
</template>
<style scoped>
.compare-course summary {
  cursor: pointer;
  color: var(--brand-strong);
  font-weight: 650;
  padding: 12px 0;
}
.compare-course section div {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 16px;
}
.compare-course p {
  white-space: pre-wrap;
  margin: 4px 0 16px;
}
.compare-course strong {
  display: block;
  color: var(--brand-strong);
}
.course-paper label {
  display: block;
  margin-top: 12px;
}

.history-paging {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  flex-wrap: wrap;
}
.history-paging a {
  padding-block: 12px;
}

.course-page {
  max-width: 820px;
  margin-inline: auto;
  overflow-wrap: anywhere;
}
.course-back {
  display: inline-flex;
  align-items: center;
  color: var(--cabin-text);
  min-height: 44px;
  font-weight: 700;
}
.course-paper {
  margin-block: 18px;
  padding: clamp(18px, 4vw, 40px);
  line-height: 1.55;
}
.course-paper :deep(h2) {
  margin: 0 0 16px;
  font-family: Georgia, serif;
  font-size: 1.45rem;
}
.course-paper :deep(.course-actions) {
  margin-top: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.course-paper blockquote {
  margin: 20px 0;
  white-space: pre-wrap;
  border-inline-start: 3px solid var(--line);
  padding: 4px 16px;
  font-style: italic;
}
.course-line {
  display: grid;
  gap: 5px;
  border-top: 1px solid var(--line);
  margin-top: 14px;
  padding: 14px 0 2px;
  color: var(--text);
  text-decoration: none;
}
.course-line time {
  font-size: 0.84rem;
  color: var(--brand-strong);
}
.course-line span {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.course-line:hover strong {
  text-decoration: underline;
}
</style>
