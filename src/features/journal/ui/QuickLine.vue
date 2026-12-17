<script setup lang="ts">
import { computed, ref, onBeforeUnmount, inject } from 'vue';
import { routerKey } from 'vue-router';
const router = inject(routerKey, null);
import { useAppStore } from '@/stores/app';
import { editorDraftKey } from '@/model/editorDraft';
import { todayKey, formatDate, addDays } from '@/services/dates';
import { unassignedResultArea } from '@/types';
import { useEditorDraft } from '@/features/editor-drafts/useEditorDraft';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { notifyJournalAdded } from '../notifyJournalAdded';
import { notifyUnknownError } from '@/services/notifications';

const props = defineProps<{ day?: string }>();
const emit = defineEmits<{ busy: [boolean] }>();
const store = useAppStore();
const today = todayKey();
const date = ref(props.day || today);
const note = ref('');
const kind = ref<'result' | 'thought' | 'event'>('result');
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
  kind.value = 'result';
  date.value = props.day || today;
}
const drafts = useEditorDraft({
  key,
  dirty,
  reset,
  value: () => JSON.stringify({ note: note.value, date: date.value, kind: kind.value }),
  baseline: () => '',
  restore(value) {
    const row = JSON.parse(value);
    if (typeof row.note !== 'string' || !['result', 'thought', 'event'].includes(row.kind) || typeof row.date !== 'string') {
      throw new Error('Invalid entry');
    }
    note.value = row.note;
    date.value = row.date;
    kind.value = row.kind;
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
        ? await store.addResult({ ...record, area: unassignedResultArea }, key.value)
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
  <!-- Recover earlier per-day drafts without introducing a second composer on Today. -->
  <form v-if="!day || dirty" class="quick-line" :class="{ 'quick-line--dirty': dirty }" @submit.prevent="save">
    <div class="line-tools">
      <select v-if="!day" v-model="date" aria-label="День первой записи" :disabled="saving">
        <option v-for="d in recent" :key="d" :value="d">
          {{ d === today ? 'Сегодня, ' : '' }}{{ formatDate(d, { day: 'numeric', month: 'long' }) }}
        </option>
      </select>
      <select v-model="kind" aria-label="Вид записи" :disabled="saving">
        <option value="result">Итог</option>
        <option value="thought">Мысль</option>
        <option value="event">Событие</option>
      </select>
    </div>
    <textarea
      v-model="note"
      :readonly="saving"
      maxlength="2000"
      rows="3"
      aria-label="Текст записи"
      placeholder="Например, после работы зашёл к друзьям."
    ></textarea>
    <div class="line-tools">
      <slot v-if="!dirty" /><small v-else role="status">{{ drafts.notice.value }}</small>
      <ActionButton type="submit" variant="primary" :disabled="!note.trim() || saving" :busy="saving" busy-label="Записываю…"
        >Записать</ActionButton
      >
    </div>
  </form>
</template>
<style scoped>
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
