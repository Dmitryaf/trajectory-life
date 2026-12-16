<script setup lang="ts">
import { ref } from 'vue';
import { downloadFile } from '@/features/export/browser';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
const props = defineProps<{ code: string; purpose: string }>();
const status = ref('');
function save() {
  const date = new Date().toLocaleDateString('ru-RU');
  const content = [
    'Траектория',
    props.purpose,
    date,
    location.origin,
    '',
    'Код восстановления',
    props.code,
    '',
    'Храните этот лист отдельно от копий. Никому не отправляйте код.',
    'Для облака войдите в аккаунт и выберите «Использовать код восстановления».',
    'Для файла выберите «Восстановить из копии» в настройках данных и откройте нужный файл кодом.',
    'Код не содержит записей и не заменяет резервную копию.',
  ].join('\r\n');
  try {
    downloadFile(
      new Blob(['\uFEFF', content], { type: 'text/plain;charset=utf-8' }),
      'trajectory-recovery-' + new Date().toISOString().slice(0, 10) + '.txt',
    );
    status.value = 'Скачивание начато. Проверьте файл и уберите его в безопасное место.';
  } catch {
    status.value = 'Не удалось скачать памятку. Перепишите код и сохраните отдельно.';
  }
}
</script>
<template>
  <div class="recovery-card">
    <p>Памятка содержит код в открытом виде. Храните её отдельно от копий. Можно распечатать.</p>
    <ActionButton type="button" variant="secondary" @click="save">Скачать памятку</ActionButton>
    <p role="status">{{ status }}</p>
    <details>
      <summary>Как сохранить код на устройстве?</summary>
      <p>
        На iPhone откройте «Пароли». В Chrome откройте настройки, затем «Google Менеджер паролей». Найдите нужную запись и сохраните код в
        защищённом примечании, если оно доступно.
      </p>
      <p>Оставьте ещё один экземпляр там, где найдёте его даже при потере телефона. Поддержка никогда не попросит код.</p>
    </details>
  </div>
</template>
<style scoped>
.recovery-card {
  font-size: 14px;
  line-height: 1.55;
  color: var(--navy);
  margin-block: 12px;
}
summary {
  cursor: pointer;
  padding-block: 10px;
}
</style>
