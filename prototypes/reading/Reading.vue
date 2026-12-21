<script setup>
import { computed, ref, nextTick } from 'vue';
import CabinHeading from '../../src/shared/ui/atmosphere/CabinHeading.vue';
import logo from '../../public/favicon.svg?inline';
import { entries } from './entries';

defineOptions({ name: 'ReadingPrototype' });

const periods = {
  week: ['Обзор недели', '25–31 мая 2026', '2026-05-25'],
  month: ['Обзор месяца', 'Май 2026', '2026-05-01'],
  memory: ['Год назад', '31 мая 2025', '2025-05-31', '2025-05-31'],
  memoryWeek: ['Год назад', '26 мая – 1 июня 2025', '2025-05-26', '2025-06-01'],
  memoryMonth: ['Год назад', 'Май 2025', '2025-05-01', '2025-05-31'],
  archive: ['За полгода', 'Декабрь — май', '2025-12-01'],
};
const mode = ref('week');
const options = new globalThis.URLSearchParams(globalThis.location.search);
const scenario = options.get('header') || 'both';
const sparse = options.has('sparse');
const memoryKey =
  new Map([
    ['week', 'memoryWeek'],
    ['month', 'memoryMonth'],
  ]).get(options.get('memory')) ?? 'memory';
const today = ref('');
const notes = ref([]);
const drafts = ref({ week: '', month: '' });
const saved = ref({});
const hidden = ref({});
const reading = ref();
const editor = ref();
const editing = ref(false);
const positions = {};
const expanded = ref({});
const period = computed(() => periods[mode.value]);
const reviews = ['week', 'month'];
const canReview = computed(() => reviews.includes(mode.value));
const invitations = computed(() => reviews.filter((key) => !saved.value[key] && !hidden.value[key]));
const days = computed(() => {
  const groups = new Map();
  for (const entry of [...entries, ...notes.value]) {
    const day = entry[0];
    if (day < period.value[2] || day > (period.value[3] ?? '2026-05-31')) continue;
    if (sparse && day >= '2026-05-25' && !['2026-05-25', '2026-05-31'].includes(day)) continue;
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push(entry);
  }
  return [...groups];
});
function date(day) {
  return new Date(day + 'T12:00').toLocaleDateString('ru', { day: 'numeric', month: 'long', weekday: 'long' });
}
async function open(key) {
  mode.value = key;
  editing.value = canReview.value && !saved.value[key];
  await nextTick();
  reading.value.showModal();
  // WebKit finalizes dialog geometry after showModal.
  globalThis.requestAnimationFrame(() => {
    if (reading.value.open && mode.value === key) reading.value.scrollTop = positions[key] ?? 0;
  });
}
function close() {
  positions[mode.value] = reading.value.scrollTop;
  reading.value.close();
}
function save() {
  if (!canReview.value) return;
  saved.value[mode.value] = drafts.value[mode.value].trim();
  editing.value = false;
  close();
}
function add() {
  notes.value.push(['2026-05-31', '', today.value.trim()]);
  today.value = '';
}
async function write() {
  if (!canReview.value) return;
  editing.value = true;
  await nextTick();
  editor.value.focus();
  editor.value.scrollIntoView({ block: 'center' });
}
</script>
<template>
  <div class="brand"><img :src="logo" alt="" width="40" height="40" />Траектория <button @click="open('archive')">За полгода</button></div>
  <main>
    <CabinHeading title="Сегодня" date="2026-05-31">
      <span class="date">Воскресенье, 31 мая 2026</span>
      <div v-if="['both', 'review'].includes(scenario) && invitations.length" class="invitations">
        <button v-for="key in invitations" :key="key" class="period" @click="open(key)">
          <span>{{ periods[key][0] }}</span
          ><small>{{ periods[key][1] }}</small>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M4 12h16m-6-6 6 6-6 6" />
          </svg>
        </button>
      </div>
    </CabinHeading>
    <button v-if="['both', 'memory'].includes(scenario)" class="bookmark" @click="open(memoryKey)">
      Год назад<small>{{ periods[memoryKey][1] }}</small>
    </button>
    <section>
      <form @submit.prevent="add">
        <label for="daily">Что хочется записать?</label>
        <textarea id="daily" v-model="today" rows="3" placeholder="Пара слов об этом дне…"></textarea>
        <div class="actions"><span>Мысль</span><button class="primary" :disabled="!today.trim()">Записать</button></div>
      </form>
      <article v-for="(entry, i) in [...notes].reverse().concat([entries.at(-1)])" :key="i">
        <small>{{ entry[1] || 'Мысль' }}</small>
        <p>{{ entry[2] }}</p>
      </article>
      <h2>Мои обзоры</h2>
      <button v-for="key in reviews" :key="key" class="row" @click="open(key)">
        {{ periods[key][1] }} <small>{{ saved[key] ? 'Прочитать' : drafts[key] ? 'Продолжить' : 'Написать обзор' }}</small>
      </button>
    </section>
  </main>
  <footer>Прототип · Вымышленные записи. Изменения действуют до перезагрузки.</footer>

  <dialog ref="reading" aria-labelledby="title" @cancel.prevent="close">
    <nav>
      <button autofocus @click="close">К «Сегодня»</button>
      <button v-if="canReview" @click="write">{{ saved[mode] ? 'Изменить обзор' : 'К черновику' }}</button>
    </nav>
    <section>
      <small>{{ period[0] }}</small>
      <h1 id="title">{{ period[1] }}</h1>
      <button
        v-if="invitations.includes(mode)"
        @click="
          hidden[mode] = true;
          close();
        "
      >
        Скрыть ссылку на «Сегодня» до {{ mode === 'week' ? 'следующей недели' : 'следующего месяца' }}
      </button>
      <p v-if="mode === 'week'" class="focus">Фокус недели · Замечать детали по дороге домой</p>
      <div v-for="[day, items] in days" :key="day" class="day">
        <h2 v-if="mode !== 'memory'">{{ date(day) }}</h2>
        <div v-for="([, title, text, area, more], i) in items" :key="i" :class="{ thought: !title }">
          <strong v-if="title">{{ title }}</strong> <small>{{ area || 'Мысль' }}</small>
          <p>{{ text }}</p>
          <details v-if="more" :open="expanded[day]" @toggle="expanded[day] = $event.target.open">
            <summary>Читать дальше</summary>
            <p>{{ more }}</p>
          </details>
        </div>
      </div>
      <div v-if="canReview" class="review">
        <form v-if="editing" @submit.prevent="save">
          <label for="draft">{{ mode === 'week' ? 'Как прошла неделя 25–31 мая 2026 года?' : 'Каким запомнился май 2026 года?' }}</label>
          <textarea id="draft" ref="editor" v-model="drafts[mode]" rows="4" placeholder="Что хочется запомнить?"></textarea>
          <button class="primary" :disabled="!drafts[mode].trim()">Сохранить обзор</button>
        </form>
        <template v-else
          ><h2>Мой обзор</h2>
          <p>{{ saved[mode] }}</p></template
        >
      </div>
    </section>
    <button class="end" @click="close">Вернуться к «Сегодня»</button>
  </dialog>
</template>
<style src="./reading.css"></style>
