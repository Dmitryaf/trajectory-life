<script setup lang="ts">
import { ref } from 'vue';
import { copyText, downloadFile } from '@/features/export/browser';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { recoveryPdf, type RecoveryPurpose } from '../recoveryPdf';
const props = defineProps<{ code: string; purpose: RecoveryPurpose }>();
const confirmed = defineModel<string>({ required: true });
const suffix = ref('');
function answer(event: Event) {
  suffix.value = (event.target as HTMLInputElement).value;
  confirmed.value = suffix.value === props.code.slice(-4) ? props.code : '';
}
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
  const kind = { 'Защищённый облачный дневник': 'diary', 'Резервные копии дневника': 'backups' }[props.purpose];
  try {
    downloadFile(
      recoveryPdf(props.code, props.purpose, now),
      'trajectory-recovery-' + kind + '-' + now.toISOString().slice(0, 10) + '.pdf',
    );
    status.value = 'Проверьте, что PDF скачался и код виден целиком.';
  } catch {
    status.value = 'Не удалось скачать памятку. Перепишите слова и сохраните отдельно.';
  }
}
</script>
<template>
  <div class="recovery-card">
    <ActionButton type="button" data-first @click="save">Скачать памятку в PDF</ActionButton>
    <ActionButton type="button" variant="secondary" @click="copy">Скопировать код</ActionButton>
    <p aria-live="polite">{{ status }}</p>
    <p>В памятке нет записей дневника. Храните её отдельно от копий. Никому не передавайте код.</p>
    <details>
      <summary>Показать код</summary>
      <code class="recovery-code" translate="no">{{ code.replace(/(.{6})(?=.{7})/g, '$1 ') }}</code>
    </details>
    <label class="code-check"
      >Последние 4 символа кода
      <input
        :value="suffix"
        type="text"
        maxlength="4"
        required
        autocomplete="off"
        autocapitalize="none"
        :spellcheck="false"
        @input="answer"
      />
    </label>
    <small>Сверьте с сохранённой памяткой. Заглавные и строчные буквы различаются.</small>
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
details,
.word-check {
  width: 100%;
  min-width: 0;
}
summary {
  color: var(--brand-strong);
  cursor: pointer;
  padding-block: 12px;
  font-weight: 650;
}
.recovery-code {
  display: block;
  padding: 12px;
  background: var(--surface-soft);
  color: var(--navy);
  font: 600 1rem/1.8 monospace;
  border-radius: 8px;
  overflow-wrap: anywhere;
}
.code-check {
  display: grid;
  gap: 6px;
}
.code-check input {
  width: 9rem;
  max-width: 100%;
  min-height: 44px;
  font: 600 1.125rem monospace;
  letter-spacing: 0.18em;
}
</style>
