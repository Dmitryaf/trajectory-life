<script setup lang="ts">
import { computed, ref } from 'vue';
import { journalChatText } from '@/features/export/chatText';
import { copyText, downloadFile, downloadAiPackage, prepareAiPackage } from '@/features/export/browser';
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
const chat = computed(() => (available.value && hasRecords.value ? journalChatText(available.value) : ''));
const copyError = ref('');
async function copyChat() {
  if (copying.value || !chat.value) {
    return;
  }
  copying.value = true;
  copyError.value = '';
  try {
    await copyText(chat.value);
    notifySaved('Текст скопирован. Вставьте его в выбранный чат.');
  } catch {
    copyError.value = 'Не удалось скопировать. Выделите текст выше или скачайте его.';
  } finally {
    copying.value = false;
  }
}
function downloadChat() {
  if (!available.value || !chat.value) {
    return;
  }
  try {
    downloadFile(
      new Blob([chat.value], { type: 'text/plain;charset=utf-8' }),
      'diary-' + available.value.start + '-' + available.value.dataThrough + '.txt',
    );
    notifyInfo('Скачивание текста началось');
  } catch (error) {
    notifyUnknownError(error, 'Не удалось скачать текст. Попробуйте скопировать его.');
  }
}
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
    notifyInfo('Скачивание файла с данными началось');
  } catch (error) {
    notifyUnknownError(error, 'Не удалось скачать данные');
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
        <strong>Данные · {{ size }}</strong>
        <span>{{ formatDate(available.start, dateStyle) }} — {{ formatDate(available.dataThrough, dateStyle) }}</span>
      </p>
      <p class="analysis-export__help">
        Траектория ничего не отправляет. Проверьте записи. Ответ вы получите в чате с нейросетью, которую выберете сами.
      </p>
      <template v-if="chat">
        <label
          >Текст для чата
          <textarea :value="chat" readonly rows="6" aria-label="Вопрос и записи для чата" />
        </label>
        <div class="analysis-export__actions">
          <ActionButton type="button" :disabled="copying" @click="copyChat">Скопировать вопрос и записи</ActionButton>
          <ActionButton type="button" variant="secondary" @click="downloadChat">Скачать текст</ActionButton>
        </div>
        <p v-if="copyError" role="alert">{{ copyError }}</p>
        <p class="analysis-export__help">
          Вставьте текст в чат или прикрепите скачанный файл. Перед отправкой уберите личные детали, которыми не хотите делиться.
        </p>
      </template>
      <h3>Файл с показателями и записями</h3>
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
      <p class="analysis-export__help">
        Для сравнения показателей скачайте подробный файл. Он также содержит настройки дневника и может включать прошлые обзоры. Проверьте
        его и приложите в чат вместе с инструкцией.
      </p>
    </template>
    <p v-else-if="available" role="status">За этот период записей нет.</p>
    <p v-else-if="payload" role="status">За этот период пока нет доступных дат.</p>

    <div class="analysis-export__actions">
      <ActionButton type="button" :disabled="!prepared" variant="secondary" @click="download">Скачать данные</ActionButton>
      <ActionButton type="button" variant="secondary" :disabled="!prepared || copying" :aria-busy="copying" @click="copy">
        Скопировать инструкцию
      </ActionButton>
    </div>
  </div>
</template>

<style scoped>
.analysis-export textarea {
  display: block;
  width: 100%;
  margin-top: 8px;
  resize: vertical;
}
.analysis-export h3 {
  margin: 8px 0 0;
  padding-top: 16px;
  border-top: 1px solid var(--desk-rule);
}
.analysis-export {
  grid-template-columns: minmax(0, 1fr);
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
