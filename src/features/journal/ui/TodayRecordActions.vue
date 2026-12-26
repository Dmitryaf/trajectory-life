<script setup lang="ts">
import { nextTick, ref, shallowRef } from 'vue';
import { useAppStore } from '@/stores/app';
import type { LifeEventRecord, ResultRecord } from '@/types';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { notifyInfo, notifySaved, notifyUnknownError } from '@/services/notifications';

type Entry = LifeEventRecord | ResultRecord;
const props = defineProps<{ record?: Entry; label: string; previousText?: string }>();
const emit = defineEmits<{ edit: []; remove: [] }>();
const store = useAppStore();
const dialog = ref<HTMLDialogElement>();
const original = shallowRef<Entry>();
const text = ref('');
const busy = ref(false);
const failure = ref('');

async function edit() {
  if (!props.record) {
    emit('edit');
    return;
  }
  original.value = props.record;
  text.value = props.record.note || props.record.title;
  failure.value = '';
  await nextTick();
  dialog.value?.showModal();
}

async function save() {
  const before = original.value;
  const value = text.value.trim();
  if (!before || !value || busy.value) {
    return;
  }
  const limit = 'area' in before ? 160 : 140;
  const preview = (s: string) => s.trim().replace(/\s+/g, ' ').slice(0, limit);
  const generated = !before.title || before.title === preview(before.note);
  const titleOnly = !before.note && value.length <= limit && !value.includes('\n');
  const fallbackTitle = generated || !before.note ? preview(value) : before.title;
  const title = titleOnly ? value : fallbackTitle;
  const note = titleOnly ? '' : value;
  busy.value = true;
  try {
    if ('area' in before) {
      await store.updateResult({ ...before, title, note }, before);
    } else {
      await store.updateLifeEvent({ ...before, title, note }, before);
    }
    dialog.value?.close();
    if ('area' in before) {
      notifySaved(before.kind === 'entry' ? 'Запись обновлена' : 'Итог обновлён');
    } else {
      notifySaved(before.type === 'insight' ? 'Мысль обновлена' : 'Событие обновлено');
    }
  } catch (error) {
    failure.value = 'Изменения не сохранены. Текст остался в форме.';
    notifyUnknownError(error, failure.value);
  } finally {
    busy.value = false;
  }
}

async function remove() {
  const record = props.record;
  if (!record) {
    emit('remove');
    return;
  }
  if (busy.value || record.id === undefined || !window.confirm('Удалить запись «' + (record.title || record.note).slice(0, 60) + '»?')) {
    return;
  }
  busy.value = true;
  try {
    if ('area' in record) {
      await store.removeResult(record.id, record);
    } else {
      await store.removeLifeEvent(record.id, record);
    }
    if ('area' in record) {
      notifyInfo(record.kind === 'entry' ? 'Запись удалена' : 'Итог удалён');
    } else {
      notifyInfo(record.type === 'insight' ? 'Мысль удалена' : 'Событие удалено');
    }
  } catch (error) {
    notifyUnknownError(error, 'Не удалось удалить запись');
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <button
    type="button"
    class="record-tool"
    :disabled="busy"
    title="Редактировать"
    :aria-label="'Редактировать · ' + label + ' · ' + (record?.title || previousText || 'Области дня')"
    @click="edit"
  >
    <UiIcon name="edit" />
  </button>
  <button
    type="button"
    class="record-tool remove"
    :disabled="busy"
    title="Удалить"
    :aria-label="'Удалить · ' + label + ' · ' + (record?.title || previousText || 'Области дня')"
    @click="remove"
  >
    <UiIcon name="delete" />
  </button>
  <dialog
    v-if="original"
    ref="dialog"
    aria-label="Редактировать запись"
    @close="original = undefined"
    @cancel="busy && $event.preventDefault()"
  >
    <form @submit.prevent="save">
      <label>Текст записи<textarea v-model="text" rows="6" required autofocus :readonly="busy" /></label>
      <p v-if="failure" role="alert">{{ failure }}</p>
      <div>
        <ActionButton type="submit" :disabled="busy || !text.trim()">Сохранить</ActionButton>
        <ActionButton type="button" variant="secondary" :disabled="busy" @click="dialog?.close()">Отмена</ActionButton>
      </div>
    </form>
  </dialog>
</template>
<style scoped>
.record-tool {
  display: grid;
  place-items: center;
  flex: 0 0 44px;
  padding: 0;
  height: 44px;
  cursor: pointer;
  color: var(--desk-leaf);
  border: 0;
  background: transparent;
  border-radius: 10px;
}
.record-tool:is(:hover, :focus-visible) {
  background: var(--desk-wash);
}
.record-tool svg {
  width: 20px;
  height: 20px;
}
.remove {
  color: var(--muted);
}
.remove:is(:hover, :focus-visible) {
  color: var(--action-danger-text);
}
dialog {
  width: min(32rem, 94vw);
  padding: clamp(14px, 4vw, 24px);
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--desk-rule);
  border-radius: 16px;
  margin: auto;
}
dialog::backdrop {
  background: var(--overlay-scrim);
}
textarea {
  display: block;
  width: 100%;
  margin-block: 12px;
  resize: vertical;
}
form div {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
