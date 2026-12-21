<script setup lang="ts">
import CabinHeading from '@/shared/ui/atmosphere/CabinHeading.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { alreadyStarted } from '@/services/deviceDiary';
const returning = alreadyStarted();
const signup = import.meta.env.VITE_ENABLE_SIGNUP === 'true';
defineEmits<{ start: [] }>();
</script>
<template>
  <main class="device-welcome">
    <CabinHeading title="Как хотите вести дневник?" />
    <section>
      <h2>{{ returning ? 'Дневник без регистрации' : 'Без регистрации' }}</h2>
      <p>Записи останутся только в этом браузере. Их сможет открыть любой, кто пользуется этим профилем.</p>
      <p v-if="!returning">Если очистить данные браузера или потерять устройство, вернуть записи можно будет только из резервной копии.</p>
      <ActionButton type="button" @click="$emit('start')">{{
        returning ? 'Продолжить вести дневник' : 'Начать без регистрации'
      }}</ActionButton>
      <h2>С аккаунтом</h2>
      <p>Записи синхронизируются между телефоном и компьютером. Дневник из браузера не переносится автоматически.</p>
      <div>
        <ActionButton v-if="signup" as="a" variant="secondary" href="/register">Создать аккаунт</ActionButton>
        <a href="/login">Войти в аккаунт</a>
      </div>
      <a href="/">← На главную</a>
    </section>
  </main>
</template>
<style scoped>
.device-welcome {
  max-width: 760px;
  margin: clamp(12px, 3vh, 40px) auto;
  padding: 0 12px;
  color: var(--navy);
}
.device-welcome :deep(h1) {
  font-size: clamp(27px, 4vw, 36px);
}
section {
  background: var(--desk-sheet);
  padding: clamp(18px, 4vw, 32px);
  border: 1px solid var(--desk-rule);
  border-radius: 0 0 12px 12px;
}
h2 {
  margin: 0 0 8px;
  font-size: 1.28rem;
}
h2:not(:first-child) {
  margin-top: 24px;
  padding-top: 22px;
  border-top: 1px solid var(--desk-rule);
}
p {
  margin: 0 0 16px;
  line-height: 1.55;
}
div {
  display: flex;
  align-items: center;
  gap: 12px 24px;
  flex-wrap: wrap;
}
a {
  color: var(--brand-strong);
  min-height: 44px;
  display: inline-flex;
  align-items: center;
}
</style>
