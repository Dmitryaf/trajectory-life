<script setup lang="ts">
import { ref } from 'vue';
import { copyText, downloadFile } from '@/features/export/browser';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { recoveryPdf, type RecoveryPurpose } from '../recoveryPdf';
const props = defineProps<{ code: string; purpose: RecoveryPurpose }>();
const status = ref('');
async function copy() {
  try {
    await copyText(props.code);
    status.value = 'Код скопирован. Сохраните его отдельно от файлов дневника.';
  } catch {
    status.value = 'Скопируйте код вручную.';
  }
}
function save() {
  const now = new Date();
  const kind = { 'Отдельная копия': 'file', 'Защищённый облачный дневник': 'diary', 'Резервные копии дневника': 'backups' }[props.purpose];
  try {
    downloadFile(
      recoveryPdf(props.code, props.purpose, now),
      'trajectory-recovery-' + kind + '-' + now.toISOString().slice(0, 10) + '.pdf',
    );
    status.value = 'Проверьте, что PDF скачался и код в нём читается.';
  } catch {
    status.value = 'Не удалось скачать памятку. Перепишите код и сохраните отдельно.';
  }
}
</script>
<template>
  <div class="recovery-card">
    <ActionButton type="button" variant="secondary" @click="save">Скачать памятку в PDF</ActionButton>
    <ActionButton v-if="purpose !== 'Защищённый облачный дневник'" type="button" variant="secondary" @click="copy"
      >Скопировать код</ActionButton
    >
    <p role="status">{{ status }}</p>
    <p>В PDF виден код. Храните памятку отдельно от копий и никому её не отправляйте. В ней нет записей дневника.</p>
  </div>
</template>
<style scoped>
.recovery-card {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 14px;
  line-height: 1.55;
  color: var(--navy);
  margin-block: 12px;
}
.recovery-card p {
  flex-basis: 100%;
  margin: 0;
}
</style>
