<script setup lang="ts">
import { ref, watch } from 'vue';
import { downloadFile } from '@/features/export/browser';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { recoveryPdf, type RecoveryPurpose } from '../recoveryPdf';
const props = defineProps<{ code: string; purpose: RecoveryPurpose }>();
const confirmed = defineModel<string>({ required: true });
const suffix = ref('');
const requested = ref(false);
const status = ref('');
function clear() {
  suffix.value = confirmed.value = status.value = '';
  requested.value = false;
}
watch(() => props.code, clear, { immediate: true });
function answer(event: Event) {
  suffix.value = (event.target as HTMLInputElement).value;
  confirmed.value = requested.value && suffix.value === props.code.slice(-4) ? props.code : '';
}
function save() {
  clear();
  const now = new Date();
  const kind = { 'Защищённый облачный дневник': 'diary', 'Резервные копии дневника': 'backups' }[props.purpose];
  try {
    downloadFile(
      recoveryPdf(props.code, props.purpose, now),
      'trajectory-recovery-' + kind + '-' + now.toISOString().slice(0, 10) + '.pdf',
    );
    requested.value = true;
  } catch {
    status.value = 'Не удалось скачать памятку. Повторите скачивание. Код останется прежним.';
  }
}
</script>
<template>
  <div class="recovery-card">
    <p>
      Скачайте памятку с кодом восстановления. Храните её отдельно от копий, там, где найдёте даже при потере устройства. Никому не
      передавайте код.
    </p>
    <ActionButton type="button" data-first @click="save">{{
      requested ? 'Скачать памятку ещё раз' : 'Скачать памятку в PDF'
    }}</ActionButton>
    <p v-if="status" role="alert">{{ status }}</p>
    <template v-if="requested">
      <p aria-live="polite">Откройте скачанный PDF и введите последние четыре символа кода. Заглавные и строчные буквы различаются.</p>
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
      <p v-if="suffix.length === 4 && !confirmed" role="alert">Символы не совпадают. Сверьте их с новой памяткой.</p>
    </template>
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
