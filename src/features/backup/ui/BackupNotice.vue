<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAppStore } from '@/stores/app';
import { usesProtectedCloud } from '@/services/cloudProtection';
import ProtectionOffer from './ProtectionOffer.vue';
import { backupOfferDue, dismissBackupOffer } from '@/services/deviceDiary';
import { RouterLink } from 'vue-router';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { useRegularBackups } from '../useRegularBackups';
const backup = useRegularBackups();
const due = backup?.due;
const store = useAppStore();
const cloudOwner = computed(() => {
  const owner = backup?.identity.value;
  if (
    import.meta.env.VITE_ENABLE_DIARY_PROTECTION !== 'true' ||
    !owner ||
    owner === 'local' ||
    !backup?.loaded.value ||
    backup.error.value
  ) {
    return '';
  }
  return store.dailyEntries.length ||
    store.results.length ||
    store.lifeEvents.length ||
    store.weeklyReviews.length ||
    store.monthlyReviews.length
    ? owner
    : '';
});
const encrypted = computed(() => usesProtectedCloud(cloudOwner.value));
const offer = ref(backupOfferDue());
function dismiss() {
  offer.value = false;
  dismissBackupOffer();
}
</script>
<template>
  <aside v-if="backup && due" aria-label="Резервные копии" class="backup-notice">
    <span v-if="due === 'failure'">Не удалось обновить копию в папке.</span>
    <span v-else-if="due === 'code'">Проверьте, сохранился ли у вас код восстановления копий.</span>
    <span v-else>Можно сохранить свежую копию дневника.</span>
    <ActionButton v-if="due === 'download'" variant="secondary" :disabled="backup.busy.value" @click="backup.create"
      >Скачать защищённую копию</ActionButton
    >
    <RouterLink v-else to="/settings#backup-settings">Проверить</RouterLink>
    <button type="button" :disabled="backup.busy.value" @click="backup.later">Завтра</button>
    <p v-if="backup.error.value" role="alert">{{ backup.error.value }}</p>
  </aside>
  <aside
    v-else-if="offer && backup?.loaded.value && !backup.plan.value && !backup.error.value"
    class="backup-notice"
    aria-label="Сохранность дневника"
  >
    <span>Записи хранятся в этом браузере. На случай потери устройства можно сохранить копию.</span>
    <RouterLink to="/settings#backup-settings" @click="dismiss">Настроить копии</RouterLink>
    <button type="button" @click="dismiss">Позже</button>
  </aside>
  <ProtectionOffer
    v-else-if="cloudOwner && (!encrypted || !backup?.plan.value)"
    :key="cloudOwner + ':' + encrypted"
    :owner="cloudOwner"
    :encrypted="encrypted"
  />
</template>
<style scoped>
.backup-notice {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
  padding: 10px 16px;
  background: var(--desk-sheet);
  color: var(--navy);
  border-bottom: 1px solid var(--desk-rule);
}
span {
  flex: 1 1 14rem;
}
button,
a {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  color: var(--brand-strong);
}
button {
  background: transparent;
  border: 0;
  cursor: pointer;
}
</style>
