<script setup lang="ts">
import { computed, inject } from 'vue';
import { RouterLink, routeLocationKey } from 'vue-router';
import { alreadyStarted, deviceDiary } from '@/services/deviceDiary';
import { usesProtectedCloud } from '@/services/cloudProtection';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import SettingsCard from '@/features/settings/ui/SettingsCard.vue';
import { useRegularBackups } from '@/features/backup/useRegularBackups';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { cloudConnection } from '../connection';
import CloudConflictActions from './CloudConflictActions.vue';
import TrustedDevice from './TrustedDevice.vue';
import ProtectDiary from './ProtectDiary.vue';

defineProps<{ active?: boolean }>();
const offerProtection = import.meta.env.VITE_ENABLE_DIARY_PROTECTION === 'true';
const route = inject(routeLocationKey, null);
const transfer = computed(() => offerProtection && route?.query.connect === 'device' && alreadyStarted());
const emit = defineEmits<{ resolved: [] }>();
const store = useAppStore();
const auth = useAuthStore();
const connection = inject(cloudConnection, null);
const offline = computed(() => connection?.online.value === false);
const checking = computed(() => connection?.checking.value || store.cloudSyncStatus === 'syncing');
const backup = useRegularBackups();
const encrypted = computed(() => !!auth.session && usesProtectedCloud(auth.session.user.id));
const copyStatus = computed(() => {
  if (!backup) {
    return '';
  }
  if (backup.error.value) {
    return 'Не удалось проверить настройки';
  }
  if (backup.waitingForNetwork.value) {
    return 'Продолжим после подключения к сети';
  }
  if (!backup.loaded.value) {
    return 'Проверяем настройки…';
  }
  const plan = backup.plan.value;
  if (!plan) {
    return 'Сохранение в файл не настроено';
  }
  if (plan.failure) {
    return 'Не удалось сохранить файл';
  }
  const when = plan.directory ? plan.verifiedAt : plan.downloadedAt;
  if (!when) {
    return 'Первая копия ещё не создана';
  }
  const date = new Date(when).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  return plan.directory ? 'Файл проверен · ' + date : 'Начато скачивание · ' + date;
});
const cloudStatusTitle = computed(() => {
  if (store.cloudSyncStatus === 'conflict') {
    return 'Обнаружены разные версии';
  }
  if (offline.value) {
    return 'Без сети';
  }
  if (checking.value) {
    return 'Идёт синхронизация';
  }
  if (store.cloudSyncStatus === 'synced') {
    return 'Облако синхронизировано';
  }
  if (store.cloudSyncStatus === 'pending') {
    return 'Ждём синхронизации';
  }
  if (store.cloudSyncStatus === 'error') {
    return 'Ошибка синхронизации';
  }
  return 'Статус облака';
});
const cloudStatusText = computed(() => {
  if (store.cloudSyncStatus === 'conflict') {
    return store.cloudSyncMessage;
  }
  if (offline.value) {
    return 'Записи доступны на устройстве. После подключения сверим их с облаком.';
  }
  if (checking.value) {
    return store.cloudSyncStatus === 'syncing' ? 'Отправляем изменения…' : 'Проверяем изменения с других устройств…';
  }
  if (store.cloudSyncStatus === 'synced' && store.cloudSyncMessage.startsWith('Облако синхронизировано:') && store.cloudSyncUpdatedAt) {
    return (
      'Последнее изменение в облаке · ' +
      new Date(store.cloudSyncUpdatedAt).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' })
    );
  }
  return store.cloudSyncMessage || 'Проверка ещё не завершена.';
});
</script>

<template>
  <SettingsCard id="cloud-settings" class="settings-card--cloud">
    <header class="settings-card__heading">
      <h2>Мои данные и защита</h2>
    </header>
    <div class="cloud-sync-note">
      <dl class="protection-overview">
        <div>
          <dt>{{ deviceDiary ? 'Дневник' : 'Автоматическая облачная копия' }}</dt>
          <dd v-if="deviceDiary">Записи хранятся в этом браузере. Вход в аккаунт откроет другой дневник.</dd>
          <dd v-else-if="!auth.configured">Облачная копия недоступна</dd>
          <dd v-else-if="!auth.session">Сессия не найдена</dd>
          <dd v-else>
            <strong role="status">{{ cloudStatusTitle }}</strong>
            <p>{{ cloudStatusText }}</p>
            <ActionButton
              v-if="connection && !offline && ['pending', 'error'].includes(store.cloudSyncStatus)"
              variant="secondary"
              :busy="checking"
              busy-label="Проверяем…"
              @click="connection.retry"
              >Проверить связь</ActionButton
            >
          </dd>
        </div>
        <div v-if="auth.session && !deviceDiary">
          <dt>{{ encrypted ? 'Дневник защищён' : 'Защита в облаке' }}</dt>
          <dd v-if="encrypted">
            Записи шифруются на устройстве до отправки в облако. Для чтения облачной копии нужен ваш ключ. Серверу видны аккаунт, время и
            размер копии. Записи в браузере и старые резервные копии остаются как прежде.
          </dd>
          <dd v-else>
            Сейчас облачная копия хранится без сквозного шифрования.
            <details v-if="offerProtection && !transfer" class="protection-compare">
              <summary>Что изменится с шифрованием?</summary>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Облачная копия</th>
                    <th scope="col">Сейчас</th>
                    <th scope="col">С защитой</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Синхронизация устройств</th>
                    <td>Да</td>
                    <td>Да</td>
                  </tr>
                  <tr>
                    <th scope="row">Записи читаются в базе данных</th>
                    <td>Да</td>
                    <td>Нет</td>
                  </tr>
                  <tr>
                    <th scope="row">Достаточно восстановить вход по почте</th>
                    <td>Да</td>
                    <td>Нет</td>
                  </tr>
                  <tr>
                    <th scope="row">Нужен отдельный пароль дневника</th>
                    <td>Нет</td>
                    <td>Да</td>
                  </tr>
                </tbody>
              </table>
              <p>
                На новом устройстве после входа понадобится пароль дневника или код восстановления. Старые копии и записи на этом устройстве
                останутся как прежде.
              </p>
            </details>
            <template v-else-if="!offerProtection"> Для личного архива можно скачать зашифрованный файл.</template>
          </dd>
        </div>
        <div v-if="backup">
          <dt><RouterLink to="/settings#backup-settings">Резервные копии</RouterLink></dt>
          <dd>
            {{ copyStatus }}
          </dd>
        </div>
        <div v-if="encrypted && !deviceDiary">
          <dt>Восстановление</dt>
          <dd>Пароль дневника или код восстановления. Сохраните код отдельно от копий.</dd>
        </div>
        <div v-if="$slots.storage">
          <dt>На устройстве</dt>
          <dd><slot name="storage" /></dd>
        </div>
      </dl>
    </div>
    <template v-if="auth.session && auth.configured && !deviceDiary">
      <CloudConflictActions v-if="store.cloudSyncStatus === 'conflict' && store.cloudConflictSnapshot" @resolved="emit('resolved')" />
      <TrustedDevice
        v-if="offerProtection && active && auth.session && encrypted"
        :key="'trusted-' + auth.session.user.id"
        :owner="auth.session.user.id"
      />

      <ProtectDiary v-if="offerProtection && active && auth.session && encrypted" :key="auth.session.user.id" rotate />
      <ProtectDiary
        v-if="offerProtection && active && auth.session && !encrypted"
        :key="auth.session.user.id + String(transfer)"
        :transfer="transfer"
      />
    </template>
  </SettingsCard>
</template>

<style scoped>
.protection-compare summary {
  color: var(--brand-strong);
  font-weight: 650;
  cursor: pointer;
  padding-block: 12px;
}
.protection-compare table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  color: var(--navy);
}
.protection-compare :is(th, td) {
  padding: 9px 4px;
  border-bottom: 1px solid var(--desk-rule);
  text-align: center;
}
.protection-compare thead th:not(:first-child) {
  overflow-wrap: normal;
  word-break: normal;
}
.protection-compare thead th:nth-child(2) {
  white-space: nowrap;
}
.protection-compare th:first-child {
  text-align: left;
  width: 52%;
  font-weight: 500;
  overflow-wrap: anywhere;
}

.cloud-sync-note {
  container-type: inline-size;
  margin-bottom: 12px;
}
.protection-overview {
  margin: 0;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.protection-overview > div {
  display: grid;
  grid-template-columns: minmax(9rem, 32%) minmax(0, 1fr);
  gap: 18px;
  border-top: 1px solid var(--desk-rule);
  padding: 14px 0;
}
.protection-overview dt {
  color: var(--navy);
  font-weight: 650;
}
.protection-overview dd {
  margin: 0;
}
.protection-overview dd :deep(p) {
  margin: 4px 0;
  color: var(--muted);
  font-size: 0.875rem;
}
.protection-overview a {
  color: var(--desk-leaf);
  text-underline-offset: 3px;
}
@container (max-width: 30rem) {
  .protection-overview > div {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
</style>
