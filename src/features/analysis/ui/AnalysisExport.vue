<script setup lang="ts">
import { computed, ref } from 'vue';
import { copyText, downloadAiPackage, prepareAiPackage } from '@/features/export/browser';
import { analysisRecordCounts, buildAnalysisInstructions, type AiReportPayload } from '@/features/export/report';
import { formatDate } from '@/services/dates';
import { notifyInfo, notifySaved, notifyUnknownError } from '@/services/notifications';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';

const props = defineProps<{ payload: AiReportPayload | null }>();
const available = computed(() => (props.payload && props.payload.start <= props.payload.dataThrough ? props.payload : null));
const hasRecords = computed(() => counts.value && Object.values(counts.value).some((n) => n > 0));
const prepared = computed(() => (available.value && hasRecords.value ? prepareAiPackage(available.value) : null));
const counts = computed(() => (available.value ? analysisRecordCounts(available.value) : null));
const copying = ref(false);
const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const dateStyle = { day: 'numeric', month: 'short', year: 'numeric' } as const;
const size = computed(() => {
  const bytes = prepared.value?.file.size ?? 0;
  if (bytes >= 1_000_000) {
    return `${number.format(bytes / 1_000_000)} МБ`;
  }
  if (bytes >= 1_000) {
    return `${number.format(bytes / 1_000)} КБ`;
  }
  return `${bytes} Б`;
});

function download() {
  if (!prepared.value) {
    return;
  }
  try {
    downloadAiPackage(prepared.value);
    notifyInfo('Скачивание JSON начато');
  } catch (error) {
    notifyUnknownError(error, 'Не удалось скачать JSON');
  }
}

async function copy() {
  if (copying.value || !available.value || !prepared.value) {
    return;
  }
  copying.value = true;
  try {
    await copyText(buildAnalysisInstructions(available.value, prepared.value.filename));
    notifySaved('Инструкция скопирована');
  } catch (error) {
    notifyUnknownError(error, 'Не удалось скопировать инструкцию');
  } finally {
    copying.value = false;
  }
}
</script>

<template>
  <div class="analysis-export">
    <template v-if="available && counts && hasRecords">
      <p class="analysis-export__file">
        <strong>JSON · {{ size }}</strong>
        <span>{{ formatDate(available.start, dateStyle) }} — {{ formatDate(available.dataThrough, dateStyle) }}</span>
      </p>
      <dl class="analysis-export__counts" aria-label="Состав файла">
        <div>
          <dt>Дневные записи</dt>
          <dd>{{ counts.entries }}</dd>
        </div>
        <div>
          <dt>Итоги</dt>
          <dd>{{ counts.results }}</dd>
        </div>
        <div>
          <dt>События и мысли</dt>
          <dd>{{ counts.events }}</dd>
        </div>
        <div>
          <dt>Обзоры периода</dt>
          <dd>{{ counts.reviews }}</dd>
        </div>
        <div v-if="counts.previousReviews">
          <dt>Предыдущие обзоры</dt>
          <dd>{{ counts.previousReviews }}</dd>
        </div>
        <div v-if="counts.courses">
          <dt>Версии ориентиров</dt>
          <dd>{{ counts.courses }}</dd>
        </div>
        <div v-if="counts.experiments">
          <dt>Эксперименты</dt>
          <dd>{{ counts.experiments }}</dd>
        </div>
      </dl>
      <p class="analysis-export__help">Скачайте файл, проверьте его содержимое и приложите его к чату вместе с инструкцией.</p>
    </template>
    <p v-else-if="available" role="status">За этот период записей нет.</p>
    <p v-else-if="payload" role="status">За этот период пока нет доступных дат.</p>

    <div class="analysis-export__actions">
      <ActionButton type="button" :disabled="!prepared" @click="download">Скачать JSON</ActionButton>
      <ActionButton type="button" variant="secondary" :disabled="!prepared || copying" :aria-busy="copying" @click="copy">
        Скопировать инструкцию
      </ActionButton>
    </div>
  </div>
</template>

<style scoped>
.analysis-export {
  display: grid;
  gap: 12px;
}
.analysis-export__file,
.analysis-export__counts,
.analysis-export__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 16px;
  margin: 0;
}
.analysis-export__counts div {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}
.analysis-export__counts dd {
  margin: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.analysis-export__file span,
.analysis-export__counts,
.analysis-export__help {
  color: var(--muted);
  font-size: 0.875rem;
}
.analysis-export__help {
  margin: 0;
}
@media (max-width: 480px) {
  .analysis-export__actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
  }
}
</style>
