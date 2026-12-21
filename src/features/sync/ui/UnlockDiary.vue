<script setup lang="ts">
import { pasteRecovery } from '@/features/backup/recoveryPaste';
import { trustedGeneration } from '@/services/deviceTrust';
import { confirmDevice } from '../trustedAccess';
import { nextTick, ref, onBeforeUnmount } from 'vue';
import AuthPaper from '@/features/auth/ui/AuthPaper.vue';
import RecoveryHelp from '@/features/auth/ui/RecoveryHelp.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { unlockCloud } from '@/services/cloudProtection';

const props = defineProps<{ owner: string }>();
const emit = defineEmits<{ exit: [] }>();
const secret = ref('');
const recovery = ref(false);
const field = ref<HTMLInputElement>();
const busy = ref(false);
const error = ref('');

const trust = import.meta.env.VITE_ENABLE_DIARY_PROTECTION === 'true' && trustedGeneration(props.owner);
const controller = new AbortController();
onBeforeUnmount(() => controller.abort());
async function recover() {
  if (busy.value) {
    return;
  }
  error.value = '';
  busy.value = true;
  try {
    await confirmDevice(props.owner, controller.signal, true);
  } catch {
    error.value = 'Устройство не подтверждено. Проверьте сеть или используйте пароль и код.';
  } finally {
    busy.value = false;
  }
}
async function open() {
  if (busy.value) {
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    await unlockCloud(props.owner, recovery.value ? { recoveryCode: secret.value } : { password: secret.value });
  } catch {
    error.value = 'Не удалось открыть дневник. Проверьте пароль или код. При первом входе на устройстве нужна сеть.';
    void nextTick(() => field.value?.focus());
  } finally {
    secret.value = '';
    busy.value = false;
  }
}
function toggle() {
  recovery.value = !recovery.value;
  secret.value = error.value = '';
  void nextTick(() => field.value?.focus());
}
</script>

<template>
  <AuthPaper class="unlock-diary" data-cabin-atmosphere>
    <form aria-labelledby="unlock-title" @submit.prevent="open">
      <h1 id="unlock-title">Открыть дневник</h1>
      <p v-if="recovery">Введите код целиком. Пробелы можно пропустить. Заглавные и строчные буквы различаются.</p>
      <p v-else>Введите пароль дневника или код восстановления. Пароль от аккаунта здесь не подойдёт.</p>
      <input v-if="!recovery" type="hidden" autocomplete="username" value="Траектория — дневник" />
      <label
        >{{ recovery ? 'Код восстановления' : 'Пароль дневника' }}
        <input
          ref="field"
          v-model="secret"
          type="password"
          :autocomplete="recovery ? 'off' : 'current-password'"
          required
          :disabled="busy"
          @paste="recovery && pasteRecovery($event)"
        />
      </label>
      <button class="switch" type="button" :disabled="busy" @click="toggle">
        {{ recovery ? 'Ввести пароль' : 'Использовать код восстановления' }}
      </button>
      <p v-if="error" role="alert">{{ error }}</p>
      <div>
        <ActionButton type="submit" :busy="busy" busy-label="Проверяю…">Открыть</ActionButton>
        <ActionButton type="button" variant="secondary" :disabled="busy" @click="emit('exit')">Выйти</ActionButton>
      </div>
    </form>
    <ActionButton v-if="trust" :disabled="busy" variant="secondary" @click="recover">Подтвердить на этом устройстве</ActionButton>
    <RecoveryHelp />
  </AuthPaper>
</template>

<style scoped>
.unlock-diary {
  max-width: 28rem;
  margin: clamp(12px, 4vh, 56px) auto;
}
h1 {
  margin: 0;
  font-size: clamp(1.65rem, 6vw, 2.1rem);
  color: var(--navy);
}
p {
  color: var(--muted);
  line-height: 1.55;
}
label {
  display: grid;
  gap: 8px;
}
input {
  min-width: 0;
}
.switch {
  padding: 12px 0;
  text-align: left;
  color: var(--navy);
  background: none;
  border: none;
  text-decoration: underline;
  cursor: pointer;
}
div {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-action);
  margin-top: var(--space-group);
}
</style>
