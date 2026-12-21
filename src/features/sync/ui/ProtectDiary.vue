<script setup lang="ts">
import { useRegularBackups } from '@/features/backup/useRegularBackups';
import { pasteRecovery } from '@/features/backup/recoveryPaste';
import { nextTick, onBeforeUnmount, ref, shallowRef } from 'vue';
import RecoveryCard from '@/features/backup/ui/RecoveryCard.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { useAppStore } from '@/stores/app';
import { linkMatchesSession } from '@/services/cloudProtection';
import { trustedGeneration } from '@/services/deviceTrust';
import { confirmDevice } from '../trustedAccess';
import { useAuthStore } from '@/stores/auth';
import { hasLocalUserData } from '../startup';
import { prepareProtection } from '../protectCloud';
import { downloadJson } from '@/features/export/browser';

const store = useAppStore();
const backup = useRegularBackups();
const auth = useAuthStore();
const props = defineProps<{ transfer?: boolean; rotate?: boolean }>();
const currentSecret = ref('');
const useCode = ref(false);
const useDevice = ref(false);
const controller = new AbortController();
function trusted() {
  const owner = auth.session?.user.id;
  const salt = owner && trustedGeneration(owner);
  return !!owner && !!salt && linkMatchesSession(owner, salt);
}
async function currentProof() {
  if (useDevice.value && auth.session) {
    return confirmDevice(auth.session.user.id, controller.signal);
  }
  return useCode.value ? { recoveryCode: currentSecret.value } : { password: currentSecret.value };
}
const requested = ref(false);
function downloadNew() {
  const file = prepared.value?.freshBackup;
  if (!file) {
    return;
  }
  try {
    downloadJson(file, 'trajectory-recovery-copy-' + new Date().toISOString().slice(0, 10) + '.json');
    requested.value = true;
  } catch {
    error.value = 'Не удалось скачать файл.';
  }
}
const editing = ref(false);
const acknowledged = ref(false);
const password = ref('');
const repeated = ref('');
const code = ref('');
const busy = ref(false);
const error = ref('');
const prepared = shallowRef<Awaited<ReturnType<typeof prepareProtection>>>();
const panel = ref<HTMLElement>();
let mounted = true;
onBeforeUnmount(() => {
  controller.abort();
  mounted = false;
});
function focusFirst() {
  void nextTick(() => panel.value?.querySelector<HTMLElement>('input:not([type=hidden]),button')?.focus());
}
function reset() {
  requested.value = useCode.value = useDevice.value = false;
  currentSecret.value = '';
  editing.value = acknowledged.value = false;
  password.value = repeated.value = code.value = error.value = '';
  prepared.value = undefined;
  focusFirst();
}
async function submit() {
  if (busy.value || !acknowledged.value) {
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    if (prepared.value) {
      await prepared.value.confirm(code.value);
      reset();
    } else {
      if (password.value !== repeated.value) {
        throw new Error('Пароли не совпадают.');
      }
      const previous = props.rotate ? await currentProof() : undefined;
      const result = await prepareProtection(store, password.value, props.transfer, previous);
      currentSecret.value = '';
      if (!mounted) {
        return;
      }
      prepared.value = result;
      password.value = repeated.value = '';
      focusFirst();
    }
  } catch (reason) {
    error.value =
      reason instanceof Error && !reason.message.includes('fetch') ? reason.message : 'Не удалось проверить защиту. Проверьте подключение.';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div ref="panel" class="protection">
    <template v-if="transfer">
      <h3>Копирование в аккаунт</h3>
      <p>{{ auth.userEmail }}</p>
      <p v-if="!editing && hasLocalUserData(store)">В аккаунте уже есть данные. Оба дневника останутся отдельными.</p>
      <p v-else>
        Скопируем сохранённые записи и настройки один раз. Дневник на устройстве и его черновики останутся на месте. Последующие изменения в
        нём не попадут в аккаунт.
      </p>
      <a v-if="!editing" href="/device/today">Вернуться к дневнику на устройстве</a>
    </template>
    <ActionButton
      v-if="!editing"
      :disabled="transfer && hasLocalUserData(store)"
      variant="secondary"
      @click="
        editing = true;
        focusFirst();
      "
      >{{ rotate ? 'Сменить пароль и код' : transfer ? 'Подготовить копию с устройства' : 'Защитить облачную копию' }}</ActionButton
    >
    <form v-else @submit.prevent="submit">
      <template v-if="!prepared">
        <h3>{{ rotate ? 'Обновить защиту дневника' : 'Задайте пароль дневника' }}</h3>
        <template v-if="rotate">
          <p>
            Подтвердите доступ прежним паролем, кодом или на доверенном устройстве. Старые файлы по-прежнему открываются прежними данными.
            Для связанных копий настройте расписание заново на каждом устройстве.
          </p>
          <label v-if="trusted()" class="confirm"
            ><input v-model="useDevice" type="checkbox" :disabled="busy" @change="currentSecret = ''" />Подтвердить на этом
            устройстве</label
          >
          <label v-if="!useDevice"
            >{{ useCode ? 'Действующий код' : 'Действующий пароль'
            }}<input
              v-model="currentSecret"
              type="password"
              :autocomplete="useCode ? 'off' : 'current-password'"
              required
              :disabled="busy"
              @paste="useCode && pasteRecovery($event)"
          /></label>
          <ActionButton
            v-if="!useDevice"
            type="button"
            variant="secondary"
            :disabled="busy"
            @click="
              useCode = !useCode;
              currentSecret = '';
            "
            >{{ useCode ? 'Подтвердить паролем' : 'Подтвердить кодом' }}</ActionButton
          >
        </template>
        <input type="hidden" autocomplete="username" value="Траектория — дневник" />
        <p>Этот пароль нужен для расшифровки записей. Можно использовать несколько слов. Сохраните пароль отдельно от пароля аккаунта.</p>
        <details>
          <summary>Что проверить перед началом</summary>
          <p>
            <template v-if="rotate">Перед сменой пароля сохраните резервную копию. </template>
            Дождитесь синхронизации, закройте другие вкладки и выйдите из аккаунта на остальных устройствах. Обновите на них приложение
            перед следующим входом.
          </p>
          <p>
            Записи в этом браузере останутся доступны. Напоминания будут работать только в открытом дневнике. Старые резервные копии не
            изменятся.
          </p>
        </details>
        <p v-if="!rotate && backup?.plan.value && !backup.plan.value.linked">
          У файлов, которые вы уже сохраняете, свой пароль и код. Для облака вы получите отдельный код. Сохраните обе памятки.
        </p>
        <p v-else-if="!rotate">Резервную копию можно скачать позже. Для неё подойдут этот же пароль и код восстановления дневника.</p>
        <p v-if="!rotate">Вернуть облачную копию к хранению без шифрования нельзя.</p>
        <label
          >{{ rotate ? 'Новый пароль дневника' : 'Пароль дневника'
          }}<input v-model="password" type="password" required autocomplete="new-password" placeholder="От 12 символов" :disabled="busy"
        /></label>
        <label
          >Повторите пароль дневника<input v-model="repeated" type="password" required autocomplete="new-password" :disabled="busy"
        /></label>
        <label class="confirm"
          ><input v-model="acknowledged" required type="checkbox" :disabled="busy" />{{
            rotate ? 'Я сохранил резервную копию и проверил другие устройства' : 'Я проверил другие устройства и вышел из аккаунта на них'
          }}</label
        >
      </template>
      <template v-else>
        <p v-if="transfer">
          Записей по дням — {{ prepared.days }}, итогов — {{ prepared.results }}, событий и мыслей — {{ prepared.events }}. Настройки
          резервных копий останутся на устройстве.
        </p>
        <h3>Сохраните код восстановления</h3>
        <p>
          Запоминать код не нужно. Сохраните его там, где сможете найти, даже если потеряете устройство. Можно скачать памятку, распечатать
          её или переписать код.
        </p>
        <p class="recovery-warning">
          <strong>Без пароля и кода поддержка не сможет восстановить доступ.</strong> Сброс пароля по почте вернёт доступ только к аккаунту.
          Если дневник ещё открыт на другом устройстве, сохраните оттуда копию.
        </p>
        <RecoveryCard v-model="code" :code="prepared.recoveryCode" purpose="Защищённый облачный дневник" />
        <template v-if="rotate">
          <p>Скачайте также файл JSON с записями. Проверьте, что он появился в загрузках, и храните отдельно от PDF с кодом.</p>
          <ActionButton type="button" variant="secondary" :disabled="busy" @click="downloadNew">Скачать новую копию</ActionButton>
        </template>
        <p v-else>
          После включения защиты вернуться к открытому хранению в облаке нельзя. Старые резервные копии останутся в прежнем виде.
        </p>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="actions">
        <ActionButton type="submit" :disabled="rotate && !!prepared && !requested" :busy="busy" busy-label="Проверяю…">{{
          prepared ? (rotate ? 'Обновить защиту' : transfer ? 'Зашифровать и скопировать' : 'Включить шифрование') : 'Получить код'
        }}</ActionButton>
        <ActionButton variant="secondary" :disabled="busy" @click="reset">Отмена</ActionButton>
      </div>
    </form>
  </div>
</template>
<style scoped>
.protection {
  margin-top: var(--space-group);
  max-width: 42rem;
  overflow-wrap: anywhere;
}
form,
label,
details[open] {
  display: grid;
  gap: 12px;
}
p,
h3 {
  margin: 0;
}
p {
  color: var(--muted);
  line-height: 1.55;
}
.recovery-warning {
  padding: 12px 16px;
  border-inline-start: 3px solid var(--desk-accent);
  background: var(--surface-soft);
}
.recovery-warning strong {
  display: block;
  color: var(--navy);
}
p[role='alert'] {
  color: var(--action-danger-text);
}
label {
  gap: 6px;
  max-width: 32rem;
}
input {
  min-width: 0;
}
.confirm {
  grid-template-columns: auto 1fr;
  gap: 10px;
  align-items: start;
}
.confirm input {
  width: 20px;
  height: 20px;
}
summary {
  color: var(--navy);
  cursor: pointer;
  text-decoration: underline;
}
.actions {
  display: flex;
  gap: var(--space-action);
  flex-wrap: wrap;
}
</style>
