<script setup lang="ts">
import { pasteRecovery } from '@/features/backup/recoveryPaste';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { linkMatchesSession, usesProtectedCloud, linkCloudBackups } from '@/services/cloudProtection';
import RecoveryCard from '@/features/backup/ui/RecoveryCard.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { checkBackupCode, prepareBackupSeries } from '@/services/diaryProtection';
import type { BackupInterval } from '@/services/backupPlan';
import { canPickDirectory, nextBackup, pickDirectory } from '../regular';
import { useRegularBackups } from '../useRegularBackups';

const emit = defineEmits<{ configuring: [value: boolean] }>();
const backup = useRegularBackups();
const plan = backup?.plan;
const linked = computed(() => usesProtectedCloud(backup?.identity.value ?? ''));
const canChoose = canPickDirectory();
const password = ref('');
const repeat = ref('');
const code = ref('');
const interval = ref<BackupInterval | 0>(0);
const step = ref<'idle' | 'password' | 'confirm' | 'destination' | 'verify' | 'disable'>('idle');
const prepared = shallowRef<Awaited<ReturnType<typeof prepareBackupSeries>>>();
const message = ref('');
const pending = ref(false);
const busy = computed(() => pending.value || backup?.busy.value);
const panel = ref<HTMLElement>();
let generation = 0;
const errors = {
  permission: 'Нет доступа к папке. Выберите её ещё раз.',
  space: 'В папке не хватило места. Освободите место или выберите другую папку.',
  write: 'Не удалось записать или проверить файл. Проверьте папку и попробуйте ещё раз.',
};
function date(value: number) {
  return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}
function reset() {
  interval.value = 0;
  generation++;
  prepared.value = undefined;
  password.value = repeat.value = code.value = message.value = '';
  pending.value = false;
  step.value = 'idle';
}
watch(() => backup?.identity.value, reset, { flush: 'sync' });
watch(step, (value) => emit('configuring', value !== 'idle'), { flush: 'sync' });
onBeforeUnmount(reset);
async function show(value: typeof step.value) {
  step.value = value;
  message.value = '';
  await nextTick();
  panel.value?.querySelector<HTMLElement>('[data-first]')?.focus();
}
function setIntervalDays(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  void backup?.update((p) => ({ ...p, interval: value === '14' ? 14 : 7, manualOnly: value === '0' }));
}
function cancel() {
  reset();
  void show('idle');
}
function validationMessage() {
  if (step.value !== 'password') {
    return step.value === 'confirm'
      ? 'Символы не совпадают. Проверьте последние 4 символа кода.'
      : 'Код не подошёл. Сверьте его с памяткой для этих копий.';
  }
  return linked.value
    ? 'Проверьте пароль дневника и код восстановления облачной копии.'
    : 'Проверьте длину пароля. Нужны хотя бы 12 символов и поддержка шифрования в браузере.';
}
async function submit() {
  if (!backup || busy.value) {
    return;
  }
  const token = generation;
  pending.value = true;
  message.value = '';
  try {
    if (step.value === 'password') {
      if (linked.value) {
        const series = await linkCloudBackups(backup.identity.value, password.value, code.value);
        if (token !== generation) {
          return;
        }
        prepared.value = { series, recoveryCode: '' };
        password.value = code.value = '';
        await show('destination');
        return;
      }
      if (password.value !== repeat.value) {
        message.value = 'Пароли не совпадают.';
        return;
      }
      const result = await prepareBackupSeries(password.value);
      if (token !== generation) {
        return;
      }
      prepared.value = result;
      password.value = repeat.value = '';
      await show('confirm');
      return;
    }
    const series = prepared.value?.series ?? plan?.value?.series;
    if (!series) {
      return;
    }
    await checkBackupCode(series, code.value);
    if (token !== generation) {
      return;
    }
    code.value = '';
    if (step.value === 'confirm') {
      await show('destination');
    } else {
      await backup.update((p) => ({ ...p, codeCheckedAt: Date.now() }));
      if (token === generation) {
        cancel();
        if (!backup.error.value) {
          message.value = 'Код подходит для этих копий.';
        }
      }
    }
  } catch {
    if (token === generation) {
      message.value = validationMessage();
    }
  } finally {
    if (token === generation) {
      pending.value = false;
    }
  }
}

async function start(folder: boolean) {
  if (!backup || busy.value) {
    return;
  }
  const token = generation;
  message.value = '';
  pending.value = true;
  try {
    const directory = folder ? await pickDirectory() : undefined;
    if (token !== generation) {
      return;
    }
    if (prepared.value) {
      await backup.enable({
        owner: backup.identity.value,
        id: crypto.randomUUID(),
        series: prepared.value.series,
        linked: linked.value,
        interval: interval.value || 7,
        manualOnly: !interval.value,
        directory,
        codeCheckedAt: Date.now(),
        remindCode: Boolean(interval.value),
      });
    } else if (directory) {
      await backup.update(
        (p) => ({
          ...p,
          directory,
          manualOnly: false,
          lastFile: undefined,
          checkedAt: undefined,
          verifiedAt: undefined,
          digest: undefined,
        }),
        true,
      );
    }
    if (token === generation && plan?.value) {
      cancel();
    }
  } catch (reason) {
    if (token === generation && !(reason instanceof DOMException && reason.name === 'AbortError')) {
      message.value = 'Не удалось открыть папку. Выберите другую.';
    }
  } finally {
    if (token === generation) {
      pending.value = false;
    }
  }
}
</script>

<template>
  <section v-if="backup" ref="panel" class="regular" aria-label="Сохранение копий">
    <template v-if="step === 'idle' && !plan && backup.loaded.value">
      <p>Сохраните записи и настройки в зашифрованный файл. Он пригодится при потере устройства.</p>
      <p>
        {{
          linked
            ? 'Подойдут пароль и код восстановления дневника.'
            : 'Задайте пароль один раз. Следующие копии в этом браузере будут открываться тем же паролем или кодом.'
        }}
      </p>
      <ActionButton data-first :disabled="busy" @click="show('password')">Сохранить копию</ActionButton>
    </template>
    <template v-else-if="step === 'idle' && plan">
      <p v-if="plan.linked && !linkMatchesSession(plan.owner, plan.series.writer.salt)" role="alert">
        Защита дневника изменилась. Сбросьте настройки копий и настройте их заново. Прежние файлы сохранятся.
      </p>
      <p v-else-if="plan.linked">Для этих файлов подходят пароль и код восстановления дневника.</p>
      <p v-else-if="linked">У этих копий свой пароль и код. Код облачного дневника к ним не подходит.</p>
      <dl>
        <div v-if="plan.directory" class="folder-row">
          <dt>Папка для копий</dt>
          <dd>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M3 5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v11H3Z" />
              <path d="M3 10h18" /></svg
            ><bdi>{{ plan.directory.name }}</bdi>
          </dd>
        </div>
        <div v-else>
          <dt>Способ сохранения</dt>
          <dd>Скачивание вручную</dd>
        </div>
        <div v-if="plan.verifiedAt">
          <dt>Файл проверен</dt>
          <dd>{{ date(plan.verifiedAt) }}</dd>
        </div>
        <div v-if="plan.checkedAt && plan.checkedAt !== plan.verifiedAt">
          <dt>Без изменений</dt>
          <dd>{{ date(plan.checkedAt) }}</dd>
        </div>
        <div v-if="plan.downloadedAt">
          <dt>Скачивание начато</dt>
          <dd>{{ date(plan.downloadedAt) }}</dd>
        </div>
        <div v-if="!plan.failure && nextBackup(plan)">
          <dt>{{ plan.directory ? 'Следующая проверка' : 'Напомнить' }}</dt>
          <dd>{{ date(nextBackup(plan)) }}</dd>
        </div>
      </dl>
      <p v-if="backup.waitingForNetwork.value" role="status">
        Для этой копии нужно сверить ключ с облаком. Продолжим после подключения к сети.
      </p>
      <p v-if="plan.failure" role="alert">{{ errors[plan.failure] }}</p>
      <p v-if="!plan.directory">Проверьте, что файл JSON появился в загрузках.</p>
      <p v-if="message" role="status">{{ message }}</p>
      <div class="regular-buttons">
        <ActionButton data-first :disabled="busy" @click="backup.create">{{
          plan.directory ? 'Создать сейчас' : 'Скачать защищённую копию'
        }}</ActionButton>
        <button type="button" class="regular-link" :disabled="busy" @click="show('verify')">Проверить код</button>
      </div>
      <details>
        <summary>{{ canChoose ? 'Папка и напоминания' : 'Напоминания и настройки' }}</summary>
        <p v-if="canChoose && !plan.directory">
          Если выберете папку, при открытии дневника он будет сохранять изменения в новый файл
          {{ plan.interval === 7 ? 'раз в неделю' : 'раз в две недели' }}.
        </p>
        <ActionButton v-if="canChoose" variant="secondary" :disabled="busy" @click="start(true)">{{
          plan.directory ? 'Изменить папку' : 'Выбрать папку'
        }}</ActionButton>
        <label
          >{{ plan.directory ? 'Как часто сохранять в папку' : 'Как часто напоминать о скачивании' }}
          <select :value="plan.manualOnly ? 0 : plan.interval" :disabled="busy" @change="setIntervalDays">
            <option v-if="!plan.directory" value="0">Не напоминать</option>
            <option value="7">Раз в неделю</option>
            <option value="14">Раз в две недели</option>
          </select>
        </label>
        <p>Код проверен {{ date(plan.codeCheckedAt) }}</p>
        <label class="code-reminder"
          ><input
            type="checkbox"
            :checked="plan.remindCode"
            :disabled="busy"
            @change="backup.update((p) => ({ ...p, remindCode: !p.remindCode }))"
          />
          Напомнить проверить код через 90 дней</label
        >
        <button class="regular-link" type="button" :disabled="busy" @click="show('disable')">Сбросить настройки копий</button>
      </details>
    </template>
    <template v-else-if="step === 'disable'">
      <p>Файлы останутся у вас. Сохраните прежний пароль или код, чтобы открыть старые копии.</p>
      <div class="regular-buttons">
        <ActionButton variant="secondary" data-first :disabled="busy" @click="cancel">Оставить как есть</ActionButton>
        <ActionButton variant="danger" :disabled="busy" @click="backup.disable().then(cancel)">Сбросить</ActionButton>
      </div>
    </template>
    <template v-else-if="step === 'destination'">
      <p>Первая копия — файл JSON с записями. Храните его отдельно от памятки с кодом.</p>
      <label
        >Как часто делать копию
        <select v-model.number="interval" data-first>
          <option :value="0">Вручную, без напоминаний</option>
          <option :value="7">Раз в неделю</option>
          <option :value="14">Раз в две недели</option>
        </select>
      </label>
      <p v-if="interval">Скачайте файл сейчас. Когда придёт время, в дневнике появится напоминание скачать следующий.</p>
      <p v-if="interval && canChoose">
        Можно выбрать папку. Тогда при открытии дневника он сам сохранит изменения в новый файл, если срок уже подошёл.
      </p>
      <div class="regular-buttons">
        <ActionButton :disabled="busy" @click="start(false)">{{
          interval ? 'Скачать и включить напоминания' : 'Скачать первую копию'
        }}</ActionButton>
        <ActionButton v-if="interval && canChoose" variant="secondary" :disabled="busy" @click="start(true)"
          >Выбрать папку и включить</ActionButton
        >
        <ActionButton variant="secondary" :disabled="busy" @click="cancel">Отмена</ActionButton>
      </div>
    </template>
    <form v-else-if="step !== 'idle'" @submit.prevent="submit">
      <template v-if="step === 'password'">
        <p>В файл попадут сохранённые записи и настройки. Черновики останутся на устройстве.</p>
        <template v-if="linked">
          <p>Для создания связанных файлов нужна сеть, чтобы проверить актуальность защиты. Скачанные файлы открываются без сети.</p>
          <p>Введите действующий пароль и код восстановления дневника один раз для настройки копий. Оба проверяются в этом браузере.</p>
          <label>Пароль дневника<input v-model="password" type="password" autocomplete="current-password" data-first required /></label>
          <label
            >Код восстановления дневника<input v-model="code" type="password" autocomplete="off" required @paste="pasteRecovery($event)"
          /></label>
        </template>
        <template v-else>
          <label
            >Придумайте пароль для копий<input
              v-model="password"
              data-first
              required
              minlength="12"
              type="password"
              autocomplete="new-password"
              placeholder="От 12 символов"
          /></label>
          <label>Повторите пароль для копий<input v-model="repeat" required type="password" autocomplete="new-password" /></label>
        </template>
      </template>
      <template v-else>
        <template v-if="step === 'confirm' && prepared">
          <p>
            <strong>Сохраните код восстановления.</strong> Если потеряете и пароль, и код, поддержка не сможет восстановить доступ к этим
            файлам.
          </p>
          <p>
            Запоминать код не нужно. Скачайте или распечатайте памятку и сохраните её там, где сможете найти, даже если потеряете
            устройство.
          </p>
          <RecoveryCard v-model="code" :code="prepared.recoveryCode" purpose="Резервные копии дневника" />
        </template>
        <template v-else>
          <p>Введите код целиком. Пробелы можно пропустить. Заглавные и строчные буквы различаются.</p>
          <label
            >Код для копий<input v-model="code" data-first type="password" required autocomplete="off" @paste="pasteRecovery($event)"
          /></label>
        </template>
      </template>
      <div class="regular-buttons">
        <ActionButton type="submit" :busy="busy" busy-label="Проверяю…">{{
          step === 'password' ? (linked ? 'Связать копии' : 'Получить код для копий') : 'Проверить код'
        }}</ActionButton>
        <ActionButton variant="secondary" :disabled="busy" @click="cancel">Отмена</ActionButton>
      </div>
    </form>
    <p v-if="message && step !== 'idle'" role="status">{{ message }}</p>
    <div v-if="backup.error.value" role="alert">
      {{ backup.error.value }} <button class="regular-link" type="button" @click="backup.refresh">Повторить</button>
    </div>
  </section>
</template>

<style scoped>
.regular {
  margin: 0;
  border-bottom: 1px solid var(--desk-rule);
  padding: 0 0 10px;
  color: var(--navy);
}

p,
dt {
  color: var(--muted);
  line-height: 1.55;
  margin: 8px 0;
}
.regular-buttons,
dl div {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px 14px;
}
dl {
  margin: 0 0 16px;
  padding: 8px 16px;
  background: var(--surface-soft);
  border-radius: 12px;
}
dl div:last-child {
  border-bottom: 0;
}
.folder-row dd {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--brand-strong);
}
.folder-row svg {
  flex: none;
}
.folder-row bdi {
  min-width: 0;
}
.regular-buttons {
  gap: 4px 22px;
}
.regular details {
  margin-top: 8px;
}
dl div {
  padding-block: 2px;
  justify-content: space-between;
  border-bottom: 1px solid var(--desk-rule);
}
dd {
  margin: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  font-weight: 600;
}
label {
  display: grid;
  max-width: 32rem;
  gap: 6px;
  margin: 12px 0;
}
input,
select {
  min-width: 0;
  max-width: 100%;
}
.code-reminder {
  display: flex;
  align-items: center;
  gap: 10px;
}
.code-reminder input {
  width: 20px;
  height: 20px;
  flex: none;
}
summary,
.regular-link {
  color: var(--brand-strong);
  min-height: 44px;
  cursor: pointer;
  padding: 10px 0;
  text-underline-offset: 4px;
}
summary {
  font-weight: 600;
}
summary:hover,
.regular-link:hover {
  text-decoration: underline;
}
.regular-link {
  text-decoration: underline;
  border: 0;
  background: transparent;
}
[role='alert'] {
  color: var(--action-danger-text);
}
</style>
