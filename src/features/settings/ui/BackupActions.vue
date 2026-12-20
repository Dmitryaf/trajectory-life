<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import RecoveryCard from '@/features/backup/ui/RecoveryCard.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { dismissBackupOffer } from '@/services/deviceDiary';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import { notifyInfo, notifySaved, notifyUnknownError } from '@/services/notifications';
import { isProtectedDiary, protectDiary, unlockDiary, type ProtectedDiary } from '@/services/diaryProtection';

import { confirmBackupImport, downloadBackup } from '@/features/backup/browser';
import { downloadJson } from '@/features/export/browser';

import { useRegularBackups } from '@/features/backup/useRegularBackups';
import RegularBackupSettings from '@/features/backup/ui/RegularBackupSettings.vue';
const configuring = ref(false);
const backup = useRegularBackups();
const props = defineProps<{ active: boolean }>();
const emit = defineEmits<{ restored: [] }>();
const store = useAppStore();
const auth = useAuthStore();
const input = ref<HTMLInputElement>();
const secretField = ref<HTMLInputElement>();
const start = ref<HTMLDivElement>();
const secret = ref('');
const repeat = ref('');
const error = ref('');
const busy = ref(false);

const verified = ref(false);
const mode = ref<'idle' | 'create' | 'password' | 'code' | 'ready'>('idle');
const selected = shallowRef<{ name: string; file: ProtectedDiary }>();
const prepared = shallowRef<Awaited<ReturnType<typeof protectDiary>>>();
let generation = 0;

function reset() {
  generation++;
  verified.value = false;
  mode.value = 'idle';
  secret.value = repeat.value = error.value = '';
  selected.value = prepared.value = undefined;
  busy.value = false;
}

watch(() => [props.active, auth.session?.user.id, store.localDataGeneration] as const, reset, { flush: 'sync' });
onBeforeUnmount(reset);

function close() {
  reset();
  void nextTick(() => start.value?.querySelector('button')?.focus());
}

function promptFor(next: 'create' | 'password' | 'code') {
  mode.value = next;
  secret.value = repeat.value = error.value = '';
  void nextTick(() => secretField.value?.focus());
}

function download() {
  try {
    if (prepared.value) {
      downloadJson(prepared.value.file, `trajectory-protected-${new Date().toISOString().slice(0, 10)}.json`);
    } else if (mode.value === 'idle') {
      downloadBackup(store.exportData());
    } else {
      return;
    }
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
    if (mode.value === 'create') {
      if (secret.value !== repeat.value) {
        error.value = 'Пароли не совпадают';
        return;
      }
      if (secret.value.trim().length < 12) {
        error.value = 'Придумайте пароль из 12 или более символов';
        return;
      }
      const result = await protectDiary(store.exportData(), secret.value, { purpose: 'backup' });
      if (current !== generation) {
        return;
      }
      prepared.value = result;
      mode.value = 'ready';
      secret.value = repeat.value = '';
      void nextTick(() => start.value?.querySelector('button')?.focus());
    } else if (selected.value) {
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
      error.value =
        mode.value === 'create'
          ? 'Не удалось зашифровать файл. Попробуйте в обновлённом браузере.'
          : 'Не удалось восстановить копию. Проверьте пароль или код и сам файл.';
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
        <div class="data-actions">
          <ActionButton variant="secondary" :busy="busy" busy-label="Открываю…" @click="chooseFile"
            >Проверить или восстановить копию</ActionButton
          >
        </div>
        <p v-if="!verified">Перед заменой вы увидите состав файла. Для проверки выберите «Отмена».</p>
        <p v-if="verified" role="status">Файл открывается. Записи и черновики не изменились.</p>
        <p id="plain-backup-warning">Файл JSON без пароля может прочитать любой, у кого он есть.</p>
        <ActionButton variant="secondary" aria-describedby="plain-backup-warning" :disabled="busy" @click="download"
          >Скачать копию без пароля</ActionButton
        >
        <details v-if="!backup || (backup.loaded.value && !backup.plan.value)">
          <summary>Отдельный файл с другим паролем</summary>
          <p>Только для этого файла придётся придумать отдельный пароль и сохранить новый код.</p>
          <ActionButton variant="secondary" :disabled="busy" @click="promptFor('create')">Создать копию с паролем</ActionButton>
        </details>
      </template>
    </template>
    <template v-else-if="mode === 'ready' && prepared">
      <strong role="status">Копия зашифрована</strong>
      <p>
        <strong>Сохраните код сейчас.</strong> Скачайте памятку, распечатайте её или перепишите код. Если потеряете и пароль, и код, этот
        файл открыть не получится.
      </p>
      <details>
        <summary>Показать код восстановления</summary>
        <code>{{ prepared.recoveryCode }}</code>
        <RecoveryCard :code="prepared.recoveryCode" purpose="Отдельная копия" />
      </details>
      <div class="data-actions">
        <ActionButton @click="download">Скачать защищённую копию</ActionButton>
        <ActionButton variant="secondary" @click="close">Закрыть</ActionButton>
      </div>
    </template>
    <form v-else @submit.prevent="submit">
      <p v-if="mode === 'create'">Этот пароль и код подойдут только к одному файлу.</p>

      <p v-else>Открыть файл «{{ selected?.name }}»? Перед заменой записей мы спросим ещё раз.</p>
      <label>
        {{ mode === 'code' ? 'Код восстановления' : 'Пароль для копии' }}
        <input
          ref="secretField"
          v-model="secret"
          type="password"
          :autocomplete="mode === 'create' ? 'new-password' : 'off'"
          required
          :disabled="busy"
          :placeholder="mode === 'create' ? 'От 12 символов' : ''"
        />
      </label>
      <label v-if="mode === 'create'"
        >Повторите пароль<input v-model="repeat" type="password" autocomplete="new-password" required :disabled="busy"
      /></label>
      <button v-else type="button" class="switch-secret" :disabled="busy" @click="promptFor(mode === 'code' ? 'password' : 'code')">
        {{ mode === 'code' ? 'Ввести пароль' : 'Использовать код восстановления' }}
      </button>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="data-actions">
        <ActionButton type="submit" :busy="busy" busy-label="Подождите…">{{
          mode === 'create' ? 'Зашифровать' : 'Открыть копию'
        }}</ActionButton>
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
.backup-actions code {
  display: block;
  padding: 12px;
  user-select: all;
  background: var(--surface);
}
.backup-actions summary {
  padding-block: 14px;
}
.backup-actions summary,
.switch-secret {
  color: var(--navy);
  text-decoration: underline;
  cursor: pointer;
}
.switch-secret {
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
