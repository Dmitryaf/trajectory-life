<script setup lang="ts">
import { pasteRecovery } from '@/features/backup/recoveryPaste';
import { ref, onBeforeUnmount } from 'vue';
import { forgetDevice, trustedGeneration } from '@/services/deviceTrust';
import { linkMatchesSession } from '@/services/cloudProtection';
import { enroll } from '../trustedAccess';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
const props = defineProps<{ owner: string }>();
const stored = ref(trustedGeneration(props.owner));
const available = window.isSecureContext && !!window.PublicKeyCredential && !!navigator.credentials;
const code = ref('');
const pending = ref(false);
const message = ref('');
const controller = new AbortController();
onBeforeUnmount(() => controller.abort());
async function save() {
  pending.value = true;
  message.value = '';
  try {
    await enroll(props.owner, code.value, controller.signal);
    stored.value = trustedGeneration(props.owner);
    message.value = 'Устройство подтверждено.';
  } catch {
    message.value = 'Проверьте код. Если устройство не поддерживает личный ключ или вы отменили проверку, используйте пароль и код.';
  } finally {
    code.value = '';
    pending.value = false;
  }
}
function remove() {
  try {
    forgetDevice(props.owner);
    stored.value = undefined;
    message.value = 'Этот браузер больше не сможет восстановить доступ. Пароль и код по-прежнему действуют.';
  } catch {
    message.value = 'Не удалось отозвать доверие. Проверьте доступ к хранилищу браузера.';
  }
}
</script>
<template>
  <details class="trusted-device">
    <summary>Доверенное устройство</summary>
    <template v-if="stored">
      <p>
        {{
          linkMatchesSession(owner, stored)
            ? 'Это устройство может подтвердить восстановление.'
            : 'Защита изменилась. Сначала уберите прежний ключ.'
        }}
      </p>
      <ActionButton variant="secondary" @click="remove">Отозвать доверие</ActionButton>
    </template>
    <form v-else-if="available" @submit.prevent="save">
      <p>
        Только для личного устройства. Если вы забудете пароль и потеряете код, понадобятся этот браузер, проверка владельца устройства и
        доступ к сети. Очистка данных браузера уберёт этот способ.
      </p>
      <p>Храните код восстановления и вне этого устройства. Для отзыва на всех устройствах смените пароль и код дневника.</p>
      <label
        >Код для подключения устройства<input
          v-model="code"
          required
          type="password"
          :disabled="pending"
          autocomplete="off"
          @paste="pasteRecovery($event)"
      /></label>
      <ActionButton type="submit" variant="secondary" :busy="pending" busy-label="Проверяю…">Доверять этому устройству</ActionButton>
    </form>
    <p v-else>Здесь доступны пароль и код восстановления.</p>
    <p role="status">{{ message }}</p>
  </details>
</template>
<style scoped>
.trusted-device {
  margin-block: 14px;
  color: var(--navy);
  line-height: 1.55;
}
summary {
  cursor: pointer;
  padding: 12px 0;
}
label {
  display: grid;
  gap: 6px;
  margin-block: 12px;
}
input {
  min-width: 0;
}
</style>
