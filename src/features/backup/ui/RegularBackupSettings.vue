<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { linkMatchesSession, usesProtectedCloud, linkCloudBackups } from '@/services/cloudProtection';
import RecoveryCard from '@/features/backup/ui/RecoveryCard.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { checkBackupCode, prepareBackupSeries } from '@/services/diaryProtection';
import type { BackupInterval } from '@/services/backupPlan';
import { canPickDirectory, nextBackup, pickDirectory } from '../regular';
import { useRegularBackups } from '../useRegularBackups';

const backup = useRegularBackups();
const plan = backup?.plan;
const linked = computed(() => usesProtectedCloud(backup?.identity.value ?? ''));
const canChoose = canPickDirectory();
const password = ref('');
const repeat = ref('');
const code = ref('');
const interval = ref<BackupInterval>(7);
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
  generation++;
  prepared.value = undefined;
  password.value = repeat.value = code.value = message.value = '';
  pending.value = false;
  step.value = 'idle';
}
watch(() => backup?.identity.value, reset, { flush: 'sync' });
onBeforeUnmount(reset);
async function show(value: typeof step.value) {
  step.value = value;
  message.value = '';
  await nextTick();
  panel.value?.querySelector<HTMLElement>('[data-first]')?.focus();
}
function setIntervalDays(event: Event) {
  const days = (event.target as HTMLSelectElement).value === '7' ? 7 : 14;
  void backup?.update((p) => ({ ...p, interval: days }));
}
function cancel() {
  reset();
  void show('idle');
}
function validationMessage() {
  if (step.value !== 'password') {
    return 'Код не подошёл. Вставьте код для регулярных копий целиком.';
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
        interval: interval.value,
        directory,
        codeCheckedAt: Date.now(),
        remindCode: true,
      });
    } else if (directory) {
      await backup.update(
        (p) => ({ ...p, directory, lastFile: undefined, checkedAt: undefined, verifiedAt: undefined, digest: undefined }),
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
  <section v-if="backup" ref="panel" class="regular" aria-labelledby="regular-title">
    <h3 id="regular-title">Регулярные копии</h3>
    <template v-if="step === 'idle' && !plan && backup.loaded.value">
      <p>
        {{
          canChoose
            ? 'Дневник может сохранять зашифрованные файлы в выбранную папку на этом устройстве.'
            : 'Здесь браузер не даёт выбрать папку. Дневник напомнит скачать зашифрованный файл.'
        }}
      </p>
      <ActionButton variant="secondary" data-first :disabled="busy" @click="show('password')">Настроить копии</ActionButton>
    </template>
    <template v-else-if="step === 'idle' && plan">
      <p v-if="plan.linked && !linkMatchesSession(plan.owner, plan.series.writer.salt)" role="alert">
        Защита дневника изменилась. Отключите регулярные копии и настройте их заново. Прежние файлы сохранятся.
      </p>
      <p v-else-if="plan.linked">Для этих файлов подходят пароль и код восстановления дневника.</p>
      <dl>
        <div>
          <dt>Куда</dt>
          <dd>{{ plan.directory?.name || 'Скачивание вручную' }}</dd>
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
        <div>
          <dt>Код проверен</dt>
          <dd>{{ date(plan.codeCheckedAt) }}</dd>
        </div>
      </dl>
      <p v-if="backup.waitingForNetwork.value" role="status">
        Для этой копии нужно сверить ключ с облаком. Продолжим после подключения к сети.
      </p>
      <p v-if="plan.failure" role="alert">{{ errors[plan.failure] }}</p>
      <p v-if="!plan.directory">Проверьте, что файл появился в загрузках. Браузер не даёт проверить его автоматически.</p>
      <p v-if="message" role="status">{{ message }}</p>
      <div class="regular-buttons">
        <ActionButton data-first :disabled="busy" @click="backup.create">{{
          plan.directory ? 'Создать сейчас' : 'Скачать защищённую копию'
        }}</ActionButton>
        <ActionButton v-if="canChoose" variant="secondary" :disabled="busy" @click="start(true)">{{
          plan.directory ? 'Изменить папку' : 'Выбрать папку'
        }}</ActionButton>
        <ActionButton variant="secondary" :disabled="busy" @click="show('verify')">Проверить код</ActionButton>
      </div>
      <label
        >Как часто
        <select :value="plan.interval" :disabled="busy" @change="setIntervalDays">
          <option value="7">Раз в неделю</option>
          <option value="14">Раз в две недели</option>
        </select>
      </label>
      <label class="code-reminder"
        ><input
          type="checkbox"
          :checked="plan.remindCode"
          :disabled="busy"
          @change="backup.update((p) => ({ ...p, remindCode: !p.remindCode }))"
        />
        Напомнить проверить код через 90 дней</label
      >
      <button class="regular-link" type="button" :disabled="busy" @click="show('disable')">Отключить регулярные копии</button>
    </template>
    <template v-else-if="step === 'disable'">
      <p>
        Файлы останутся у вас. Для них понадобится прежний пароль или код. При новой настройке проверьте, какой код понадобится для новых
        файлов.
      </p>
      <div class="regular-buttons">
        <ActionButton variant="secondary" data-first :disabled="busy" @click="cancel">Оставить включёнными</ActionButton>
        <ActionButton variant="danger" :disabled="busy" @click="backup.disable().then(cancel)">Отключить</ActionButton>
      </div>
    </template>
    <template v-else-if="step === 'destination'">
      <p>Первая копия сохранится сейчас. Дальше проверим, есть ли изменения, когда вы откроете дневник. Старые файлы останутся на месте.</p>
      <p v-if="canChoose">
        Выберите отдельную папку. Если она синхронизируется с другим устройством, копии останутся доступны и при потере этого устройства.
      </p>
      <div class="regular-buttons">
        <ActionButton v-if="canChoose" data-first :disabled="busy" @click="start(true)">Выбрать папку и включить</ActionButton>
        <ActionButton data-first variant="secondary" :disabled="busy" @click="start(false)">Скачать и включить напоминания</ActionButton>
        <ActionButton variant="secondary" :disabled="busy" @click="cancel">Отмена</ActionButton>
      </div>
    </template>
    <form v-else-if="step !== 'idle'" @submit.prevent="submit">
      <template v-if="step === 'password'">
        <p>В копию попадут сохранённые записи и настройки. Черновики останутся на устройстве.</p>
        <label
          >Как часто<select v-model.number="interval">
            <option :value="7">Раз в неделю</option>
            <option :value="14">Раз в две недели</option>
          </select></label
        >
        <template v-if="linked">
          <p>Для создания связанных файлов нужна сеть, чтобы проверить актуальность защиты. Скачанные файлы открываются без сети.</p>
          <p>Свяжите новые копии с защитой дневника. Пароль и код проверяются в этом браузере.</p>
          <label>Пароль дневника<input v-model="password" type="password" autocomplete="current-password" data-first required /></label>
          <label>Код восстановления дневника<input v-model="code" type="password" autocomplete="off" required /></label>
        </template>
        <template v-else>
          <label
            >Пароль для регулярных копий<input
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
            Один код откроет все файлы этой серии. Сохраните его отдельно, например в менеджере паролей. Показать его повторно не получится.
          </p>
          <details>
            <summary data-first>Показать код для копий</summary>
            <code>{{ prepared.recoveryCode }}</code>
            <RecoveryCard :code="prepared.recoveryCode" purpose="Регулярные копии" />
          </details>
        </template>
        <p v-else>Введите код, который вы сохранили при настройке регулярных копий.</p>
        <label>Код для регулярных копий<input v-model="code" data-first type="password" required autocomplete="off" /></label>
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
  margin: 16px 0;
  border-block: 1px solid var(--desk-rule);
  padding: 16px 0;
  color: var(--navy);
}
h3 {
  font-size: 21px;
  margin: 0 0 8px;
  font-weight: 500;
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
  gap: 8px 14px;
}
dl {
  max-width: 34rem;
}
dl div {
  justify-content: space-between;
  border-bottom: 1px solid var(--desk-rule);
}
dd {
  margin: 0;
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
  text-decoration: underline;
  text-underline-offset: 4px;
}
.regular-link {
  border: 0;
  background: transparent;
}
code {
  display: block;
  padding: 14px;
  background: var(--surface-soft);
  user-select: all;
  overflow-wrap: anywhere;
}
[role='alert'] {
  color: var(--action-danger-text);
}
</style>
