<script setup lang="ts">
import { computed, ref, onBeforeUnmount, inject } from 'vue';
import { routerKey } from 'vue-router';
const router = inject(routerKey, null);
import { useAppStore } from '@/stores/app';
import { editorDraftKey } from '@/model/editorDraft';
import { todayKey, formatDate, addDays } from '@/services/dates';
import { unassignedResultArea, resultAreaOptions, type ResultRecord } from '@/types';
import { useEditorDraft } from '@/features/editor-drafts/useEditorDraft';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { notifyJournalAdded } from '../notifyJournalAdded';
import { notifyUnknownError } from '@/services/notifications';

const props = defineProps<{ day?: string; returning?: boolean }>();
const emit = defineEmits<{ busy: [boolean] }>();
const store = useAppStore();
const today = todayKey();
const date = ref(props.day || today);
const note = ref('');
const kind = ref<'result' | 'thought' | 'event'>('result');
const area = ref<ResultRecord['area']>(unassignedResultArea);
const examples = {
  result: 'Например, после работы поужинал и лёг спать.',
  thought: 'Например, мне проще гулять сразу после работы.',
  event: 'Например, Саша позвал меня в бассейн.',
};
const kinds = [
  { id: 'result', label: 'Итог' },
  { id: 'thought', label: 'Мысль' },
  { id: 'event', label: 'Событие' },
] as const;
const areas = computed(() => [
  ...resultAreaOptions,
  ...store.settings.customLifeAreaOptions.filter((item) => !item.archived || item.id === area.value),
]);
const saving = ref(false);
const recent = computed(() => {
  const dates = Array.from({ length: 21 }, (_, i) => addDays(today, -i));
  if (!dates.includes(date.value)) {
    dates.push(date.value);
  }
  return dates;
});
const key = computed(() => editorDraftKey('line:' + (props.day || 'first')));
const dirty = computed(() => Boolean(note.value));
function reset() {
  note.value = '';
  area.value = unassignedResultArea;
  kind.value = 'result';
  date.value = props.day || today;
}
const drafts = useEditorDraft({
  key,
  dirty,
  reset,
  value: () => JSON.stringify({ note: note.value, date: date.value, kind: kind.value, area: area.value }),
  baseline: () => '',
  restore(value) {
    const row = JSON.parse(value);
    if (typeof row.note !== 'string' || !['result', 'thought', 'event'].includes(row.kind) || typeof row.date !== 'string') {
      throw new Error('Invalid entry');
    }
    note.value = row.note;
    date.value = row.date;
    kind.value = row.kind;
    area.value =
      resultAreaOptions.some((item) => item.id === row.area) || store.settings.customLifeAreaOptions.some((item) => item.id === row.area)
        ? row.area
        : unassignedResultArea;
  },
});
drafts.restore();
onBeforeUnmount(() => {
  if (dirty.value && !drafts.suspended.value) {
    void drafts.flush();
  }
});
async function save() {
  const text = note.value.trim();
  if (!text || saving.value) {
    return;
  }
  const origin = router?.currentRoute.value;
  const day = date.value;
  const selected = kind.value;
  saving.value = true;
  emit('busy', true);
  try {
    await drafts.flush();
    if (!drafts.currentOwner()) {
      return;
    }
    drafts.suspended.value = true;
    const record = { date: day, title: text.replace(/\s+/g, ' ').slice(0, selected === 'result' ? 160 : 140), note: text };
    const id =
      selected === 'result'
        ? await store.addResult({ ...record, area: area.value }, key.value)
        : await store.addLifeEvent({ ...record, type: selected === 'thought' ? 'insight' : 'event' }, key.value);
    if (!drafts.currentOwner()) {
      return;
    }
    reset();
    drafts.saved();
    notifyJournalAdded(selected, day, id);
    if (!props.day && router && router.currentRoute.value === origin) {
      drafts.suspended.value = false;
      await router.replace({ path: '/today', query: { date: day } });
    }
  } catch (error) {
    notifyUnknownError(error, 'Не удалось записать. Текст остался в форме.');
  } finally {
    drafts.suspended.value = false;
    saving.value = false;
    emit('busy', false);
  }
}
</script>
<template>
  <form class="quick-line" :class="{ 'quick-line--dirty': dirty, 'quick-line--first': !day }" @submit.prevent="save">
    <h2 v-if="day">{{ returning ? 'Как прошёл сегодняшний день?' : 'Что хочется записать?' }}</h2>
    <div v-else class="first-date">
      <select v-model="date" aria-label="День первой записи" :disabled="saving">
        <option v-for="d in recent" :key="d" :value="d">
          {{ d === today ? 'Сегодня, ' : '' }}{{ formatDate(d, { day: 'numeric', month: 'long' }) }}
        </option>
      </select>
    </div>
    <textarea
      v-model="note"
      :readonly="saving"
      :aria-describedby="!day && !dirty ? 'first-example' : undefined"
      maxlength="2000"
      rows="3"
      aria-label="Текст записи"
      :placeholder="day ? 'Пара слов об этом дне…' : examples[kind]"
    ></textarea>
    <div class="type-picker" role="group" aria-label="Вид записи">
      <button
        v-for="item in kinds"
        :key="item.id"
        type="button"
        :disabled="saving"
        :aria-pressed="kind === item.id"
        @click="kind = item.id"
      >
        {{ item.label }}
      </button>
    </div>
    <span v-if="!day && !dirty" id="first-example" class="example-hint" role="status">{{ examples[kind] }}</span>
    <div class="line-tools">
      <select v-if="day && kind === 'result'" v-model="area" aria-label="Область жизни" :disabled="saving">
        <option v-for="opt in areas" :key="opt.id" :value="opt.id">{{ opt.id === unassignedResultArea ? '＋ Область' : opt.label }}</option>
      </select>
      <slot v-if="!dirty" /><small v-else-if="!day" role="status">{{ drafts.notice.value }}</small>
      <ActionButton type="submit" variant="primary" :disabled="!note.trim() || saving" :busy="saving" busy-label="Записываю…"
        >Записать</ActionButton
      >
    </div>
    <details v-if="day && !store.results.length && !store.lifeEvents.length" class="note-ideas">
      <summary>Не знаю, о чём написать</summary>
      <ul>
        <li>Как прошёл ваш день?</li>
        <li>О чём вы думали по дороге домой?</li>
        <li>Что сегодня порадовало или расстроило?</li>
        <li>Чего хотелось, но так и не получилось сделать?</li>
        <li>Чем запомнился вечер?</li>
      </ul>
    </details>
    <small v-if="day" class="line-status" role="status">{{ dirty ? drafts.notice.value : '' }}</small>
  </form>
</template>
<style scoped>
.note-ideas {
  grid-column: 1/-1;
  font-size: 0.875rem;
  line-height: 1.55;
}
.note-ideas summary {
  cursor: pointer;
  color: var(--desk-leaf);
  padding: 10px 0;
}
h2 {
  font: 400 clamp(22px, 3vw, 26px)/1.2 var(--desk-type);
  margin: 8px 0 0;
  color: var(--desk-ink);
}
.quick-line:not(.quick-line--first) {
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}
.quick-line:not(.quick-line--first) textarea {
  padding: 0 2px;
  resize: vertical;
}
@media (min-width: 730px) {
  .quick-line:not(.quick-line--first) {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 14px 24px;
    align-items: center;
  }
  .quick-line:not(.quick-line--first) h2,
  .quick-line:not(.quick-line--first) textarea {
    grid-column: 1/-1;
  }
}
.first-date {
  min-width: 0;
}
.first-date select {
  padding-inline: 0;
}
.example-hint {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.quick-line--first {
  grid-template-columns: minmax(0, 1fr);
}
.quick-line--first .type-picker {
  border-bottom: 1px solid var(--desk-rule);
}
.quick-line--first textarea {
  padding-inline: 0;
}
.quick-line--first .line-tools {
  display: grid;
  min-height: 60px;
  grid-template-columns: minmax(0, 1fr) auto;
}
.quick-line--first .line-tools small {
  min-width: 0;
  line-height: 1.35;
}
@media (max-width: 380px) {
  .quick-line--first .line-tools button {
    padding-inline: 10px;
    min-width: 0;
  }
}
.type-picker {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.type-picker button {
  min-height: 44px;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--muted);
  font-weight: 650;
  padding: 0 14px;
}
.type-picker button[aria-pressed='true'] {
  border-color: var(--desk-accent);
  color: var(--desk-ink);
  background: var(--desk-wash);
  border-radius: 8px 8px 0 0;
}
.line-status {
  grid-column: 1/-1;
  min-height: 1.2em;
  line-height: 1.2;
  color: var(--muted);
  font-size: 12px;
}
.quick-line:not(.quick-line--first) .line-tools button {
  margin-left: auto;
}
@media (max-width: 380px) {
  .type-picker button {
    padding: 0 9px;
  }
}

.quick-line {
  display: grid;
  min-width: 0;
  gap: 12px;
  padding: 12px 0;
}
.line-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.line-tools small {
  color: var(--muted);
  flex: 1;
  min-width: 100px;
}
select {
  max-width: 100%;
  width: auto;
  min-height: 44px;
  background: transparent;
  color: var(--desk-leaf);
  border: 0;
  border-bottom: 1px solid var(--desk-rule);
  font-weight: 600;
}
textarea {
  background: repeating-linear-gradient(transparent 0 31px, var(--desk-rule) 31px 32px);
  width: 100%;
  border: 0;
  resize: vertical;
  font: 400 18px/32px var(--desk-type);
  padding: 0 4px;
  color: var(--desk-ink);
}
</style>
