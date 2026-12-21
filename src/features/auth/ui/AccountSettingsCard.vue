<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import PasswordField from '@/shared/ui/forms/PasswordField.vue';
import SettingsCard from '@/features/settings/ui/SettingsCard.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import { useAccountSettings } from '../useAccountSettings';
import { deviceDiary, deviceAvailable, alreadyStarted } from '@/services/deviceDiary';
import TelemetryConsent from '@/features/telemetry/ui/TelemetryConsent.vue';

const canConnect = import.meta.env.VITE_ENABLE_DIARY_PROTECTION === 'true';
defineProps<{
  passwordRecoveryRequested: boolean;
}>();

const emit = defineEmits<{
  localDataReset: [];
}>();

const { auth, changePassword, deleteAccount, newPassword, newPasswordConfirmation, passwordUpdateStatus, session, signOut, userEmail } =
  useAccountSettings(() => emit('localDataReset'));
</script>

<template>
  <SettingsCard class="settings-card--account settings-card--career">
    <header class="settings-card__heading">
      <h2>Аккаунт и безопасность</h2>
      <p v-if="!deviceDiary">Управляйте входом, паролем и удалением аккаунта отдельно от копий данных.</p>
    </header>
    <div v-if="deviceDiary" class="cloud-sync-note">
      <strong>Дневник на этом устройстве</strong>
      <p>После входа откроется отдельный дневник аккаунта. Записи в этом браузере останутся на месте.</p>
      <ActionButton as="a" variant="secondary" href="/login">Открыть аккаунт</ActionButton>
      <p v-if="canConnect">Чтобы перенести сохранённые записи, выберите пустой аккаунт. Исходный дневник останется на устройстве.</p>
      <ActionButton v-if="canConnect" as="a" variant="secondary" href="/login?connect=device">Скопировать в пустой аккаунт</ActionButton>
    </div>
    <div v-else-if="!auth.configured" class="cloud-sync-note">
      <strong>Аккаунт недоступен</strong>
      <p>В этой сборке облачный вход не настроен.</p>
    </div>
    <template v-else-if="session">
      <div class="cloud-session">
        <div>
          <strong>{{ userEmail }}</strong>
        </div>
        <ActionButton variant="secondary" class="cloud-session__logout" type="button" :disabled="auth.loading" @click="signOut"
          >Выйти</ActionButton
        >
      </div>
      <details class="account-security" :open="passwordRecoveryRequested">
        <summary>Изменить пароль</summary>
        <div class="settings-field-stack account-security__form">
          <FormFieldLabel for="new-password">Новый пароль</FormFieldLabel>
          <PasswordField
            id="new-password"
            v-model="newPassword"
            autocomplete="new-password"
            minlength="8"
            placeholder="Не меньше 8 символов"
          />
          <FormFieldLabel for="new-password-confirmation">Повтори пароль</FormFieldLabel>
          <PasswordField
            id="new-password-confirmation"
            v-model="newPasswordConfirmation"
            autocomplete="new-password"
            minlength="8"
            placeholder="Повтори пароль"
          />
          <ActionButton variant="secondary" type="button" :disabled="auth.loading || !newPassword" @click="changePassword">
            Сохранить новый пароль
          </ActionButton>
          <p v-if="passwordUpdateStatus" class="settings-status" role="status" aria-live="polite">
            {{ passwordUpdateStatus }}
          </p>
        </div>
      </details>
      <TelemetryConsent />
    </template>
    <div v-else class="cloud-sync-note">
      <strong>Сессия не найдена</strong>
      <p>Обновите страницу и войдите снова, чтобы управлять аккаунтом.</p>
    </div>
    <div v-if="deviceAvailable && !deviceDiary" class="account-action">
      <div>
        <strong>Дневник без регистрации</strong>
        <p>Записи останутся в этом браузере. Данные из аккаунта туда не переносятся.</p>
      </div>
      <ActionButton as="a" variant="secondary" href="/device/today">{{
        alreadyStarted() ? 'Продолжить вести дневник' : 'Начать без регистрации'
      }}</ActionButton>
    </div>
    <div v-if="!deviceDiary && auth.configured && session" class="account-action danger-zone">
      <div>
        <strong>Удаление аккаунта</strong>
        <p>Аккаунт, облачная копия и данные на этом устройстве будут удалены.</p>
      </div>
      <ActionButton variant="danger" type="button" :disabled="auth.loading" @click="deleteAccount">Удалить аккаунт</ActionButton>
    </div>
    <nav class="account-documents" aria-label="Документы приложения">
      <a href="/privacy" target="_blank" rel="noopener">Приватность и защита данных</a>
      <a href="/data-policy" target="_blank" rel="noopener">Политика конфиденциальности</a>
      <a href="/terms" target="_blank" rel="noopener">Условия использования</a>
    </nav>
  </SettingsCard>
</template>

<style scoped>
.cloud-sync-note a.secondary-button {
  display: inline-flex;
  align-items: center;
  margin-block: 8px;
  text-align: center;
}
.account-documents {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin-top: 20px;
  font-size: 13px;
  line-height: 1.5;
}
.account-documents a {
  padding-block: 8px;
  color: var(--brand-strong);
}
.settings-field-stack {
  display: grid;
  gap: 8px;
  margin-bottom: 18px;
}
.cloud-session strong {
  color: var(--navy);
}
.cloud-session p {
  margin: 4px 0 0;
  font-size: 13px;
}
.cloud-session {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  margin-bottom: 14px;
  padding: 14px 16px;
  border: 1px solid var(--review-cue-positive-border);
  border-radius: 15px;
  background: var(--review-cue-positive-surface);
}
.cloud-session__logout {
  flex: 0 0 auto;
  min-height: 42px;
  padding: 10px 14px;
}
.account-security__form {
  padding: 2px 14px 14px;
}
.account-security__form .secondary-button {
  width: fit-content;
}
.cloud-sync-note {
  padding: 14px 16px;
  border: 1px solid var(--account-settings-info-border);
  border-radius: 15px;
  background: var(--account-settings-info-surface);
}
.cloud-sync-note strong {
  color: var(--navy);
}
.cloud-sync-note p {
  margin: 4px 0 0;
  font-size: 13px;
}
.account-security {
  margin-top: 12px;
  border: 1px solid var(--line);
  border-radius: 15px;
  background: var(--period-details-surface);
}
.account-security summary {
  cursor: pointer;
  padding: 13px 14px;
  color: var(--form-disclosure-text);
  font-size: 13px;
  font-weight: 800;
}
.settings-status {
  margin: 12px 0 0;
  color: var(--accent-dark);
  font-size: 13px;
  font-weight: 750;
}
.account-action {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 16rem);
  align-items: center;
  gap: 16px;
  padding-block: 20px;
  border-bottom: 1px solid var(--line);
}
.account-action strong {
  color: var(--navy);
}
.account-action p {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.5;
  max-width: 52ch;
}
.account-action :is(a, button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  text-align: center;
}
.account-action a {
  border: 1px solid var(--line);
  border-radius: 14px;
}
@media (max-width: 720px) {
  .account-action {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .account-action :is(a, button) {
    width: 100%;
  }
  .cloud-session {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
