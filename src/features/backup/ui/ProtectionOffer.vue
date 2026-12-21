<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import { claimProtectionOffer, deferProtectionOffer } from '../protectionOffer';

const props = defineProps<{ owner: string; encrypted: boolean }>();
const visible = ref(claimProtectionOffer(props.owner, props.encrypted));
function dismiss(never: boolean) {
  visible.value = false;
  deferProtectionOffer(props.owner, props.encrypted, never);
}
</script>

<template>
  <aside v-if="visible" class="privacy-offer" :aria-label="encrypted ? 'Копия на случай потери доступа' : 'Защита дневника'">
    <svg
      viewBox="0 0 56 64"
      width="46"
      height="54"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linejoin="round"
    >
      <path d="M12 6h32v49H12a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5Z" fill="currentColor" fill-opacity=".09" />
      <path d="M7 50q0-5 5-5h32M14 6v39m-2 5h30" />
      <path d="M20 48h8v13l-4-3-4 3Z" fill="var(--desk-accent)" stroke="none" />
      <rect x="31" y="23" width="19" height="15" rx="3" fill="var(--desk-sheet)" />
      <path d="M36 23v-4a4.5 4.5 0 0 1 9 0v4m-4.5 5v5" />
    </svg>
    <div>
      <h2>{{ encrypted ? 'Сохранить копию дневника?' : 'Дополнительная защита дневника' }}</h2>
      <p v-if="encrypted">
        Можно сохранять зашифрованные файлы в папку или получать напоминания о скачивании. Подойдут пароль и код восстановления дневника.
      </p>
      <p v-else>Включите сквозное шифрование, чтобы записи шифровались на вашем устройстве перед отправкой в облако.</p>
      <div class="offer-actions">
        <RouterLink :to="encrypted ? '/settings#backup-settings' : '/settings#cloud-settings'">{{
          encrypted ? 'Настроить копии' : 'Защитить дневник'
        }}</RouterLink>
        <button type="button" aria-label="Напомнить через месяц" @click="dismiss(false)">Через месяц</button>
        <button type="button" @click="dismiss(true)">Не напоминать</button>
      </div>
    </div>
  </aside>
</template>
<style scoped>
.privacy-offer {
  display: flex;
  gap: 16px;
  padding: 18px clamp(16px, 4vw, 36px) 10px;
  color: var(--desk-ink);
  background: var(--desk-sheet);
  border-bottom: 1px solid var(--desk-rule);
}
svg {
  flex: none;
  color: var(--desk-leaf);
}
h2 {
  margin: 0;
  font-size: 1.35rem;
}
p {
  max-width: 65ch;
  margin: 6px 0;
  line-height: 1.5;
  font-size: 0.94rem;
}
.offer-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 18px;
  align-items: center;
}
button,
a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--brand-strong);
}
button {
  padding: 0;
  background: transparent;
  border: 0;
  font-size: 0.875rem;
  cursor: pointer;
  color: var(--muted);
}
button:hover,
a:hover {
  color: var(--desk-ink);
  text-decoration: underline;
}
a {
  font-weight: 700;
  text-underline-offset: 3px;
}
@media (max-width: 540px) {
  .privacy-offer {
    position: relative;
  }
  svg {
    position: absolute;
    top: 16px;
    left: 16px;
    width: 32px;
    height: 38px;
  }
  h2 {
    display: flex;
    align-items: center;
    min-height: 38px;
    padding-left: 44px;
    font-size: 1.15rem;
    line-height: 1.25;
  }
  a {
    flex-basis: 100%;
  }
}
</style>
