<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue';
import type { SelfReminder } from '@/model/selfReminder';
import type { CloudOperationScope } from '@/services/cloudOperation';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { downloadJson } from '@/features/export/browser';
import { parseReminderCollection, reminderCollection, type ReminderSelection } from '../import';
import ReminderReadingList from './ReminderReadingList.vue';

const props = defineProps<{ blocked: boolean }>();
const store = useAppStore();
const auth = useAuthStore();
const selection = shallowRef<{ items: SelfReminder[]; scope: CloudOperationScope }>();
const fileInput = useTemplateRef<HTMLInputElement>('reminderFile');
const busy = ref(false);
const error = ref('');
const message = ref('');
const fileOptions = [
  { id: 'principle', label: 'Скачать принципы' },
  { id: 'question', label: 'Скачать вопросы' },
  { id: 'all', label: 'Скачать всё' },
] as const;
function download(category: ReminderSelection) {
  if (props.blocked || busy.value) {
    return;
  }
  error.value = '';
  try {
    const data = reminderCollection(store.selfReminders, category);
    if (data.items.length) {
      downloadJson(data, 'trajectory-reminders-' + category + '.json');
    }
  } catch {
    error.value = 'Не удалось сохранить файл. Повторите попытку.';
  }
}
let selectionVersion = 0;
const preview = computed(() => {
  if (!selection.value) {
    return undefined;
  }
  const ids = new Set(store.selfReminders.map((item) => item.id));
  const additions = selection.value.items.filter((item) => !ids.has(item.id));
  return {
    additions,
    existing: selection.value.items.length - additions.length,
  };
});

function reset(clearFile = true) {
  selectionVersion += 1;
  selection.value = undefined;
  error.value = '';
  message.value = '';
  if (clearFile && fileInput.value) {
    fileInput.value.value = '';
  }
}

watch(
  () => [auth.session?.user.id, store.localDataGeneration],
  () => reset(),
  { flush: 'sync' },
);

async function selectFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || busy.value || props.blocked) {
    return;
  }
  reset(false);
  const version = selectionVersion;
  const scope = store.createCloudOperationScope();
  try {
    const items = parseReminderCollection(await file.text());
    if (version === selectionVersion) {
      scope.assertCurrent();
      selection.value = { items, scope };
    }
  } catch (cause) {
    if (version === selectionVersion) {
      input.value = '';
      error.value = cause instanceof Error ? cause.message : 'Не удалось прочитать файл напоминаний.';
    }
  }
}

async function addReminders() {
  if (busy.value || props.blocked || !selection.value || !preview.value?.additions.length) {
    return;
  }
  const { items, scope } = selection.value;
  const version = selectionVersion;
  busy.value = true;
  error.value = '';
  try {
    const { added, existing } = await store.importSelfReminders(items, scope);
    if (version === selectionVersion) {
      reset();
      message.value = `Добавлено: ${added}. Уже было: ${existing}.`;
    }
  } catch {
    if (version === selectionVersion) {
      error.value = 'Не удалось добавить напоминания. Проверьте хранилище и повторите попытку.';
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <details data-disclosure class="reminder-import">
    <summary>Импорт и экспорт</summary>
    <div class="reminder-import__body">
      <template v-if="store.selfReminders.length">
        <p>
          Файл JSON не зашифрован. В него войдут и архивные записи выбранного типа. Ответы на вопросы останутся в дневнике. «Скачать всё»
          включает также прежние записи.
        </p>
        <div class="reminder-import__actions">
          <ActionButton
            v-for="option in fileOptions"
            :key="option.id"
            variant="secondary"
            :disabled="busy || blocked || (option.id !== 'all' && !store.selfReminders.some((row) => row.category === option.id))"
            @click="download(option.id)"
            >{{ option.label }}</ActionButton
          >
        </div>
      </template>
      <label>
        Загрузить из файла
        <input ref="reminderFile" type="file" accept=".json,application/json" :disabled="busy || blocked" @change="selectFile" />
      </label>
      <p v-if="blocked" role="status">Сохраните или отмените правки в редакторе, чтобы продолжить.</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <p v-if="message" role="status">{{ message }}</p>
      <div v-if="selection && preview">
        <div class="reminder-import__counts" role="status">
          <strong>Будет добавлено: {{ preview.additions.length }}</strong>
          <span>Уже есть: {{ preview.existing }}</span>
        </div>
        <p>Совпадающие идентификаторы будут пропущены. Ваши правки сохранятся.</p>
        <div class="reminder-import__actions">
          <ActionButton :disabled="blocked || !preview.additions.length" :busy="busy" busy-label="Добавляю…" @click="addReminders">
            Добавить напоминания
          </ActionButton>
          <ActionButton variant="secondary" :disabled="busy" @click="reset()">Отменить импорт</ActionButton>
        </div>
        <details v-if="selection.items.length" data-disclosure>
          <summary>Посмотреть записи</summary>
          <ReminderReadingList :reminders="selection.items" compact />
        </details>
      </div>
    </div>
  </details>
</template>

<style scoped>
.reminder-import {
  max-width: 760px;
  margin-block: 16px;
  border-block: 1px solid var(--line);
}
.reminder-import summary {
  min-height: 44px;
  padding-block: 10px;
  color: var(--brand-strong);
  font-weight: 650;
  cursor: pointer;
}
.reminder-import__body {
  padding: 2px 0 16px;
}
.reminder-import label {
  display: grid;
  gap: 6px;
  margin-bottom: 12px;
  font-weight: 650;
}
.reminder-import input {
  width: min(100%, 360px);
  min-width: 0;
  min-height: 44px;
  font: inherit;
}
.reminder-import__counts,
.reminder-import__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.reminder-import__actions {
  margin-block: 12px 4px;
}
.reminder-import p {
  margin-block: 8px;
  color: var(--muted);
}
.reminder-import p[role='alert'] {
  color: var(--action-danger-text);
}
</style>
