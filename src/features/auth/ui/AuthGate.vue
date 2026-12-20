<script setup lang="ts">
import RecoveryHelp from '@/features/auth/ui/RecoveryHelp.vue';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { computed, nextTick, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import PasswordField from '@/shared/ui/forms/PasswordField.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import FormFieldLabel from '@/shared/ui/forms/FormFieldLabel.vue';
import PwaInstallGuide from '@/features/pwa/ui/PwaInstallGuide.vue';
import { useAuthStore } from '@/stores/auth';
import AuthPaper from './AuthPaper.vue';
import { deviceAvailable } from '@/services/deviceDiary';

import BrandMark from '@/shared/ui/branding/BrandMark.vue';
import EyebrowText from '@/shared/ui/typography/EyebrowText.vue';
import { currentTermsAcceptance } from '@/model/legalDocuments';

type Mode = 'sign-in' | 'sign-up' | 'forgot';
const emit = defineEmits<{ navigate: [mode: Mode] }>();
const props = withDefaults(defineProps<{ initialMode?: Mode }>(), { initialMode: 'sign-in' });

const auth = useAuthStore();
const mode = ref<Mode>(props.initialMode === 'sign-up' && !auth.signupEnabled ? 'sign-in' : props.initialMode);
const forgotten = computed(() => mode.value === 'forgot');
const title = computed(() => {
  if (forgotten.value) {
    return 'Восстановить доступ';
  }
  return mode.value === 'sign-up' ? 'Создайте аккаунт' : 'Войдите в «Траекторию»';
});
const email = ref('');
const emailInput = ref<HTMLInputElement | null>(null);
const password = ref('');
const passwordConfirmation = ref('');
const termsAccepted = ref(false);
const status = ref('');
const confirmationEmail = ref('');
const statusIsError = ref(false);
const submitLabel = computed(() => {
  if (forgotten.value) {
    return auth.loading ? 'Отправляем…' : 'Отправить ссылку';
  }
  if (auth.operation === 'signing-up') {
    return 'Создаём аккаунт…';
  }
  if (auth.operation === 'signing-in') {
    return 'Входим…';
  }
  return mode.value === 'sign-up' ? 'Создать аккаунт' : 'Войти';
});

const canSubmit = computed(() => {
  if (email.value.trim().length <= 3 || auth.loading) {
    return false;
  }
  if (mode.value === 'sign-in') {
    return password.value.length >= 6;
  }
  return password.value.length >= 8 && password.value === passwordConfirmation.value && termsAccepted.value;
});

const submitIssue = computed(() => {
  if (email.value.trim().length <= 3) {
    return 'Укажи email.';
  }
  const minimumLength = mode.value === 'sign-up' ? 8 : 6;
  if (password.value.length < minimumLength) {
    return `Пароль должен содержать не меньше ${minimumLength} символов.`;
  }
  if (mode.value === 'sign-up' && password.value !== passwordConfirmation.value) {
    return 'Пароли не совпадают.';
  }
  if (mode.value === 'sign-up' && !termsAccepted.value) {
    return 'Чтобы создать аккаунт, примите Условия использования.';
  }
  return '';
});

watch(submitIssue, (_issue, previousIssue) => {
  if (previousIssue && statusIsError.value && status.value === previousIssue) {
    status.value = '';
    statusIsError.value = false;
  }
});

function selectMode(nextMode: Mode) {
  if (auth.loading || (nextMode === 'sign-up' && !auth.signupEnabled)) {
    return;
  }
  emit('navigate', nextMode);
  void showMode(nextMode);
}
watch(
  () => props.initialMode,
  (next) => {
    if (next !== mode.value) {
      void showMode(next);
    }
  },
);
async function showMode(nextMode: Mode) {
  mode.value = nextMode;
  password.value = '';
  passwordConfirmation.value = '';
  termsAccepted.value = false;
  status.value = '';
  statusIsError.value = false;
  confirmationEmail.value = '';
  auth.error = '';
  auth.notice = '';
  await nextTick();
  emailInput.value?.focus();
}

async function submit() {
  if (forgotten.value) {
    return requestPasswordReset();
  }
  if (!canSubmit.value) {
    status.value = submitIssue.value;
    statusIsError.value = true;
    return;
  }
  status.value = '';
  statusIsError.value = false;
  try {
    if (mode.value === 'sign-up') {
      const result = await auth.signUp(email.value.trim(), password.value, currentTermsAcceptance());
      confirmationEmail.value = result.confirmationRequired ? email.value.trim() : '';
      status.value = result.confirmationRequired ? '' : 'Аккаунт создан.';
    } else {
      await auth.signIn(email.value.trim(), password.value);
      status.value = 'Вход выполнен.';
    }
    password.value = '';
    passwordConfirmation.value = '';
  } catch {
    password.value = '';
    passwordConfirmation.value = '';
    status.value = auth.error || 'Действие не выполнено.';
    statusIsError.value = true;
  }
}

async function resendConfirmation() {
  if (!confirmationEmail.value || auth.loading) {
    return;
  }
  status.value = '';
  statusIsError.value = false;
  try {
    await auth.resendSignupConfirmation(confirmationEmail.value);
    status.value = 'Письмо отправлено повторно. Проверьте входящие и папку «Спам».';
  } catch {
    status.value = auth.error || 'Действие не выполнено.';
    statusIsError.value = true;
  }
}

async function editConfirmationEmail() {
  confirmationEmail.value = '';
  termsAccepted.value = false;
  status.value = '';
  statusIsError.value = false;
  await nextTick();
  emailInput.value?.focus();
}

async function continueToSignIn() {
  selectMode('sign-in');
  await nextTick();
  emailInput.value?.focus();
}

async function requestPasswordReset() {
  if (email.value.trim().length <= 3 || auth.loading) {
    status.value = 'Сначала укажи email.';
    statusIsError.value = true;
    return;
  }
  status.value = '';
  statusIsError.value = false;
  try {
    await auth.requestPasswordReset(email.value.trim());
    status.value = 'Если аккаунт существует, письмо для восстановления отправлено.';
  } catch {
    status.value = auth.error || 'Действие не выполнено.';
    statusIsError.value = true;
  }
}
</script>

<template>
  <section class="auth-shell" data-cabin-atmosphere>
    <AuthPaper class="auth-card">
      <div class="auth-card__brand">
        <BrandMark />
        <div>
          <EyebrowText tag="p">{{ mode === 'sign-up' ? 'Новый аккаунт' : 'Ваш дневник' }}</EyebrowText>
          <h2>{{ title }}</h2>
        </div>
      </div>

      <a v-if="deviceAvailable && !confirmationEmail && !forgotten" class="auth-choice" href="/device/today?choose=1">
        <strong>Вести дневник без регистрации</strong>
        <span>Записи останутся в этом браузере. Для переноса понадобится резервная копия.</span>
      </a>
      <div v-if="!confirmationEmail" class="auth-mode">
        <template v-if="forgotten"
          ><button type="button" :disabled="auth.loading" @click="selectMode('sign-in')">Вернуться ко входу</button></template
        >
        <template v-else-if="auth.signupEnabled">
          <span>{{ mode === 'sign-in' ? 'Нет аккаунта?' : 'Уже есть аккаунт?' }}</span>
          <button type="button" :disabled="auth.loading" @click="selectMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')">
            {{ mode === 'sign-in' ? 'Создать аккаунт' : 'Войти' }}
          </button>
        </template>
        <template v-else>
          <span>Регистрация сейчас закрыта. Войти можно с существующим аккаунтом.</span>
          <RouterLink to="/#product">Посмотреть примеры приложения</RouterLink>
        </template>
      </div>

      <section v-if="confirmationEmail" class="auth-confirmation" aria-labelledby="auth-confirmation-title" aria-live="polite">
        <div class="auth-confirmation__mark"><UiIcon name="result" /></div>
        <h3 id="auth-confirmation-title">Аккаунт создан</h3>
        <p>
          Мы отправили письмо на <strong>{{ confirmationEmail }}</strong
          >.
        </p>
        <ol>
          <li>Откройте письмо от «Траектории».</li>
          <li>Подтвердите почту по ссылке.</li>
          <li>Вернитесь сюда и войдите в аккаунт.</li>
        </ol>
        <p class="auth-confirmation__note">Если письма нет, проверьте папку «Спам» или отправьте его ещё раз.</p>
        <div class="auth-confirmation__actions">
          <ActionButton variant="primary" type="button" :disabled="auth.loading" @click="continueToSignIn">Перейти ко входу</ActionButton>
          <ActionButton
            variant="secondary"
            type="button"
            :disabled="auth.loading"
            :busy="auth.operation === 'resending-confirmation'"
            busy-label="Отправляем письмо…"
            @click="resendConfirmation"
            >Отправить письмо ещё раз</ActionButton
          >
          <button class="auth-reset" type="button" :disabled="auth.loading" @click="editConfirmationEmail">Изменить email</button>
        </div>
      </section>

      <form v-else class="auth-form" :aria-busy="auth.loading" @submit.prevent="submit">
        <p v-if="forgotten" class="auth-form__intro">
          Укажите почту, с которой вы зарегистрировались. Мы отправим ссылку для смены пароля.
        </p>
        <p v-if="mode === 'sign-up'" id="signup-account-hint" class="auth-form__intro">
          После регистрации нужно подтвердить email по ссылке из письма.
        </p>
        <label class="form-control">
          <FormFieldLabel tag="span">Email</FormFieldLabel>
          <input
            ref="emailInput"
            v-model="email"
            type="email"
            autocomplete="username"
            inputmode="email"
            required
            placeholder="you@example.com"
            :aria-describedby="mode === 'sign-up' ? 'signup-account-hint' : undefined"
          />
        </label>
        <div v-if="!forgotten" class="form-control">
          <FormFieldLabel for="auth-password">Пароль</FormFieldLabel>
          <PasswordField
            id="auth-password"
            v-model="password"
            :autocomplete="mode === 'sign-up' ? 'new-password' : 'current-password'"
            required
            :minlength="mode === 'sign-up' ? 8 : 6"
            :aria-describedby="mode === 'sign-up' ? 'signup-password-hint' : undefined"
            placeholder="Пароль"
          />
          <button
            v-if="mode === 'sign-in' && !confirmationEmail"
            class="auth-reset"
            type="button"
            :disabled="auth.loading"
            :aria-busy="auth.operation === 'requesting-password-reset'"
            @click="selectMode('forgot')"
          >
            Не помню пароль
          </button>
          <small v-if="mode === 'sign-up'" id="signup-password-hint" class="auth-field-hint">Не меньше 8 символов.</small>
        </div>
        <template v-if="mode === 'sign-up'">
          <div class="form-control">
            <FormFieldLabel for="auth-password-confirmation">Повторите пароль</FormFieldLabel>
            <PasswordField
              id="auth-password-confirmation"
              v-model="passwordConfirmation"
              autocomplete="new-password"
              required
              minlength="8"
            />
          </div>
        </template>
        <div v-if="mode === 'sign-up'" class="auth-terms">
          <input id="auth-terms" v-model="termsAccepted" type="checkbox" :disabled="auth.loading" aria-labelledby="auth-terms-label" />
          <label id="auth-terms-label" for="auth-terms"
            >Принимаю
            <RouterLink class="auth-policy-link" to="/terms" target="_blank" rel="noopener">Условия использования</RouterLink>.</label
          >
        </div>
        <p v-if="mode === 'sign-up'" class="auth-field-hint">
          <RouterLink class="auth-policy-link" to="/data-policy" target="_blank" rel="noopener">Как обрабатываются ваши данные</RouterLink>
        </p>
        <ActionButton variant="primary" type="submit" :disabled="auth.loading">
          <span v-if="auth.loading" class="auth-button-spinner" aria-hidden="true"></span>
          {{ submitLabel }}
        </ActionButton>
      </form>
      <p
        v-if="status || auth.error || auth.notice"
        class="settings-status"
        :class="{ 'settings-status--error': statusIsError }"
        :role="statusIsError ? 'alert' : 'status'"
        :aria-live="statusIsError ? 'assertive' : 'polite'"
      >
        {{ status || auth.error || auth.notice }}
      </p>
      <RecoveryHelp v-if="!confirmationEmail && mode !== 'sign-up'" />
      <PwaInstallGuide />
    </AuthPaper>
  </section>
</template>

<style scoped src="./AuthGate.css"></style>
