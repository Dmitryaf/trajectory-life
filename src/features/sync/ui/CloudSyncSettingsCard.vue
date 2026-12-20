<script setup lang="ts">
import { computed, inject } from 'vue';
import { routeLocationKey } from 'vue-router';
import { alreadyStarted, deviceDiary } from '@/services/deviceDiary';
import { usesProtectedCloud } from '@/services/cloudProtection';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import SettingsCard from '@/features/settings/ui/SettingsCard.vue';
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
const cloudStatusTitle = computed(() => {
  if (store.cloudSyncStatus === 'synced') {
    return 'Облако синхронизировано';
  }
  if (store.cloudSyncStatus === 'syncing') {
    return 'Идёт синхронизация';
  }
  if (store.cloudSyncStatus === 'pending') {
    return 'Ждём синхронизации';
  }
  if (store.cloudSyncStatus === 'conflict') {
    return 'Обнаружены разные версии';
  }
  return 'Статус облака';
});
const cloudStatusText = computed(() => store.cloudSyncMessage || 'Синхронизация готова.');
</script>

<template>
  <SettingsCard id="cloud-settings" class="settings-card--cloud">
    <header class="settings-card__heading">
      <h2>{{ deviceDiary ? 'На этом устройстве' : 'Автоматическая облачная копия' }}</h2>
    </header>
    <div v-if="deviceDiary" class="cloud-sync-note">
      <strong>Записи хранятся в этом браузере</strong>
      <p>При очистке данных браузера вы можете потерять дневник. Сохраните копию отдельно от устройства.</p>
    </div>
    <div v-else-if="!auth.configured" class="cloud-sync-note">
      <strong>Облачная копия недоступна</strong>
      <p>В этой сборке синхронизация не настроена.</p>
    </div>
    <template v-else>
      <div v-if="auth.session" class="cloud-sync-note" :class="`cloud-sync-note--${store.cloudSyncStatus}`">
        <strong>{{ cloudStatusTitle }}</strong>
        <p v-if="usesProtectedCloud(auth.session.user.id)">
          Записи шифруются до отправки. У поддержки нет ключа. Серверу видны аккаунт, время и размер копии. В браузере записи доступны, как
          и прежде. Защита не меняет старые файлы.
        </p>
        <p v-else>Записи синхронизируются с аккаунтом без сквозного шифрования. Для личного архива можно скачать зашифрованный файл.</p>
        <p>{{ cloudStatusText }}</p>
        <p v-if="store.cloudSyncError">Ошибка: {{ store.cloudSyncError }}</p>
        <CloudConflictActions v-if="store.cloudSyncStatus === 'conflict' && store.cloudConflictSnapshot" @resolved="emit('resolved')" />
      </div>
      <div v-else class="cloud-sync-note">
        <strong>Сессия не найдена</strong>
        <p>Обновите страницу и войдите снова. До входа приложение не загружает записи.</p>
      </div>
      <TrustedDevice
        v-if="offerProtection && active && auth.session && usesProtectedCloud(auth.session.user.id)"
        :key="'trusted-' + auth.session.user.id"
        :owner="auth.session.user.id"
      />
      <p v-if="auth.session" class="muted">Изменения с других устройств появляются, когда приложение открыто.</p>
      <ProtectDiary
        v-if="offerProtection && active && auth.session && usesProtectedCloud(auth.session.user.id)"
        :key="auth.session.user.id"
        rotate
      />
      <ProtectDiary
        v-if="offerProtection && active && auth.session && !usesProtectedCloud(auth.session.user.id)"
        :key="auth.session.user.id + String(transfer)"
        :transfer="transfer"
      />
    </template>
  </SettingsCard>
</template>

<style scoped>
.cloud-sync-note {
  padding: 14px 16px;
  border: 1px solid var(--account-settings-info-border);
  border-radius: 15px;
  background: var(--account-settings-info-surface);
}
.cloud-sync-note strong {
  color: var(--navy);
}
.cloud-sync-note > p {
  margin: 4px 0 0;
  font-size: 13px;
}
</style>
