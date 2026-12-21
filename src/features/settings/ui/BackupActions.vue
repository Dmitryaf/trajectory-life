<script setup lang="ts">
import { pasteRecovery } from '@/features/backup/recoveryPaste';
import { nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { dismissBackupOffer } from '@/services/deviceDiary';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { notifyInfo, notifySaved, notifyUnknownError } from '@/services/notifications';
import { isProtectedDiary, unlockDiary, type ProtectedDiary } from '@/services/diaryProtection';

import { confirmBackupImport, downloadBackup } from '@/features/backup/browser';

import RegularBackupSettings from '@/features/backup/ui/RegularBackupSettings.vue';
const configuring = ref(false);
const props = defineProps<{ active: boolean }>();
const emit = defineEmits<{ restored: [] }>();
const store = useAppStore();
const auth = useAuthStore();
const input = ref<HTMLInputElement>();
const secretField = ref<HTMLInputElement>();
const start = ref<HTMLDivElement>();
const secret = ref('');
const error = ref('');
const busy = ref(false);

const verified = ref(false);
const mode = ref<'idle' | 'password' | 'code'>('idle');
const selected = shallowRef<{ name: string; file: ProtectedDiary }>();
let generation = 0;

function reset() {
  generation++;
  verified.value = false;
  mode.value = 'idle';
  secret.value = error.value = '';
  selected.value = undefined;
  busy.value = false;
}

watch(() => [props.active, auth.session?.user.id, store.localDataGeneration] as const, reset, { flush: 'sync' });
onBeforeUnmount(reset);

function close() {
  reset();
  void nextTick(() => start.value?.querySelector<HTMLButtonElement>('.restore-copy button')?.focus());
}

function promptFor(next: 'password' | 'code') {
  mode.value = next;
  secret.value = error.value = '';
  void nextTick(() => secretField.value?.focus());
}

function download() {
  try {
    downloadBackup(store.exportData());
    dismissBackupOffer();
    notifyInfo('Скачивание резервной копии начато');
  } catch (reason) {
    notifyUnknownError(reason, 'Не удалось скачать резервную копию');
  }
}

async function restore(payload: unknown, name: string) {
  const syncCloud = Boolean(auth.session);
  if (!confirmBackupImport(payload, name, syncCloud)) {
    close();
    verified.value = true;
    return;
  }
  await store.importData(payload, { syncCloud });
  emit('restored');
  notifySaved('Резервная копия восстановлена на этом устройстве');
  close();
}

function chooseFile() {
  verified.value = false;
  input.value?.click();
}
async function readFile() {
  const file = input.value?.files?.[0];
  if (!file || busy.value) {
    return;
  }
  reset();
  const current = generation;
  busy.value = true;
  try {
    const payload: unknown = JSON.parse(await file.text());
    if (current !== generation) {
      return;
    }
    if (isProtectedDiary(payload)) {
      selected.value = { name: file.name, file: payload };
      promptFor('password');
    } else {
      await restore(payload, file.name);
    }
  } catch {
    // Invalid JSON errors can contain fragments of personal text.
    if (current === generation) {
      notifyUnknownError(new Error('Проверьте файл резервной копии'), 'Не удалось восстановить копию');
    }
  } finally {
    if (input.value) {
      input.value.value = '';
    }
    if (current === generation) {
      busy.value = false;
    }
  }
}

async function submit() {
  if (busy.value) {
    return;
  }
  error.value = '';
  const current = generation;
  busy.value = true;
  try {
    if (selected.value) {
      const { file, name } = selected.value;
      const key = mode.value === 'code' ? { recoveryCode: secret.value } : { password: secret.value };
      const data = await unlockDiary(file, key, { purpose: 'backup' });
      if (current !== generation) {
        return;
      }
      secret.value = '';
      await restore(data, name);
    }
  } catch {
    if (current === generation) {
      error.value = 'Не удалось восстановить копию. Проверьте пароль или код и сам файл.';
    }
  } finally {
    if (current === generation) {
      busy.value = false;
    }
  }
}
</script>

<template>
  <div ref="start" class="backup-actions">
    <template v-if="mode === 'idle'">
      <RegularBackupSettings v-if="active" @configuring="configuring = $event" />
      <template v-if="!configuring">
        <section class="restore-copy" aria-labelledby="restore-heading">
          <div>
            <h3 id="restore-heading">Проверить или восстановить копию</h3>
            <p v-if="verified" role="status">Файл открывается. Записи и черновики не изменились.</p>
            <p v-else id="restore-info">Сначала вы увидите даты и количество записей. Записи изменятся только после подтверждения.</p>
          </div>
          <ActionButton
            variant="secondary"
            :aria-describedby="verified ? undefined : 'restore-info'"
            :busy="busy"
            busy-label="Открываю…"
            @click="chooseFile"
            >Выбрать файл</ActionButton
          >
        </section>
        <details class="plain-copy">
          <summary>Экспорт без пароля</summary>
          <div class="plain-copy-row">
            <p id="plain-backup-warning">Любой, у кого окажется этот файл JSON, сможет прочитать записи.</p>
            <ActionButton variant="secondary" aria-describedby="plain-backup-warning" :disabled="busy" @click="download"
              >Скачать копию без пароля</ActionButton
            >
          </div>
        </details>
      </template>
    </template>
    <form v-else @submit.prevent="submit">
      <p>Открыть файл «{{ selected?.name }}»? Перед заменой записей мы спросим ещё раз.</p>
      <label>
        {{ mode === 'code' ? 'Код восстановления' : 'Пароль для копии' }}
        <input
          ref="secretField"
          v-model="secret"
          type="password"
          autocomplete="off"
          required
          :disabled="busy"
          @paste="mode === 'code' && pasteRecovery($event)"
        />
      </label>
      <p v-if="mode === 'code'">Введите код целиком. Пробелы можно пропустить. Заглавные и строчные буквы различаются.</p>
      <button type="button" class="switch-secret" :disabled="busy" @click="promptFor(mode === 'code' ? 'password' : 'code')">
        {{ mode === 'code' ? 'Ввести пароль' : 'Использовать код восстановления' }}
      </button>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="data-actions">
        <ActionButton type="submit" :busy="busy" busy-label="Подождите…">Открыть копию</ActionButton>
        <ActionButton variant="secondary" :disabled="busy" @click="close">Отмена</ActionButton>
      </div>
    </form>
    <input ref="input" hidden type="file" accept="application/json" :disabled="busy" @change="readFile" />
  </div>
</template>

<style scoped>
.backup-actions {
  margin-top: var(--space-group);
  overflow-wrap: anywhere;
}
.restore-copy,
.plain-copy-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 24px;
  padding-block: 18px;
}
.restore-copy > div,
.plain-copy-row > p {
  flex: 1 1 16rem;
  min-width: 0;
}
.restore-copy h3 {
  font-family: var(--desk-type);
  font-size: 20px;
  font-weight: 500;
  margin: 0;
  color: var(--navy);
}
.restore-copy button,
.plain-copy-row button {
  max-width: 100%;
  white-space: normal;
}
.plain-copy {
  border-top: 1px solid var(--desk-rule);
}
.plain-copy summary {
  padding-block: 14px;
  cursor: pointer;
  color: var(--brand-strong);
  font-weight: 600;
}
.plain-copy summary:hover {
  text-decoration: underline;
}
.plain-copy-row {
  padding-top: 0;
}
.backup-actions p {
  color: var(--muted);
  font-size: 0.92rem;
  margin: 12px 0 8px;
}
.backup-actions label {
  display: grid;
  gap: 6px;
  margin: 12px 0;
  max-width: 32rem;
}
.backup-actions input {
  min-width: 0;
  width: 100%;
}
.switch-secret {
  color: var(--navy);
  text-decoration: underline;
  cursor: pointer;
  padding: 6px 0;
  border: none;
  background: none;
  text-align: left;
}
.data-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-action);
  margin-top: var(--space-group);
}
.backup-actions p[role='alert'] {
  color: var(--action-danger-text);
}
</style>
