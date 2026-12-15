<script setup lang="ts">
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { Toaster } from 'vue-sonner';
import BrandMark from '@/shared/ui/branding/BrandMark.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import type { UiIconName } from '@/shared/ui/icons/icons';
import 'vue-sonner/style.css';
import AccountMenu from '@/features/auth/ui/AccountMenu.vue';
import AuthGate from '@/features/auth/ui/AuthGate.vue';
import EyebrowText from '@/shared/ui/typography/EyebrowText.vue';
import { clearFirstUseFunnel } from '@/features/first-use/funnel';
import { useProductTelemetry } from '@/features/telemetry/useProductTelemetry';
import { isFirstUsePrimary } from '@/features/first-use/priority';
import { createResumeCloudRefresh } from '@/features/sync/resume';
import { prepareLocalCacheOwner, reconcileCloudSnapshotAfterResume, reconcileCloudSnapshotOnStartup } from '@/features/sync/startup';
import { hasUnsavedSyncEditors, onUnsavedSyncEditorsChange } from '@/features/sync/editing';
import { subscribeToCloudSnapshot } from '@/services/cloudSync';
import { configureErrorMonitoring, reportClientError } from '@/services/errorMonitoring';
import { notifyInfo, notifyUnknownError } from '@/services/notifications';
import { useAppStore } from '@/stores/app';
import { initializeEditorDraftTab } from '@/model/editorDraft';
import { useAuthStore } from '@/stores/auth';
import { provideReviewReminders } from '@/features/reviews/useReviewReminders';
import { provideScheduledReminders } from '@/features/scheduled-reminders/useScheduledReminders';
import { useOrbitWeeklyDecision } from '../useOrbitWeeklyDecision';
import { useOrbitSummary } from '../useOrbitSummary';

const store = useAppStore();
const auth = useAuthStore();
const router = useRouter();
const ConsentExperience = defineAsyncComponent(() => import('@/features/telemetry/ui/ConsentExperience.vue'));
const FeedbackDialog = defineAsyncComponent(() => import('@/features/feedback/ui/FeedbackDialog.vue'));
const PasswordResetScreen = defineAsyncComponent(() => import('@/features/auth/ui/PasswordResetScreen.vue'));
const canOpenApp = computed(() => auth.initialized && auth.isAuthenticated);
const requestedAuthMode = computed(() => (router.currentRoute.value.query.mode === 'sign-up' ? 'sign-up' : 'sign-in'));
const feedbackEnabled = import.meta.env.VITE_FEEDBACK_ENABLED === 'true';
const appDataReady = ref(false);
const loadedOwner = ref('');
const appDataLoadError = ref('');
const appDataLoadingText = ref('Загружаю записи…');
const effectiveLoadError = computed(() => store.loadError || appDataLoadError.value);
const reminderOwner = computed(() => auth.session?.user.id ?? (auth.requiresAuth ? '' : 'local'));
const reminderDataReady = computed(
  () =>
    canOpenApp.value &&
    appDataReady.value &&
    loadedOwner.value === (auth.session?.user.id ?? '') &&
    store.loaded &&
    !effectiveLoadError.value &&
    !auth.recoveryRequired,
);
const reviewReminders = provideReviewReminders(store, reminderOwner, reminderDataReady);
// The optional extension supplies a private port only after the user enables sharing in Orbit.
useOrbitWeeklyDecision(store, reminderDataReady);
const {
  request: orbitRequest,
  connected: orbitConnected,
  allow: allowOrbit,
  disconnect: disconnectOrbit,
} = useOrbitSummary(store, reminderDataReady);
provideScheduledReminders(store, reminderOwner, reminderDataReady, reviewReminders.reminders, reviewReminders.dismissed);
const flushProductTelemetry = useProductTelemetry(
  () =>
    canOpenApp.value &&
    appDataReady.value &&
    loadedOwner.value === (auth.session?.user.id ?? '') &&
    store.loaded &&
    !effectiveLoadError.value &&
    !auth.recoveryRequired,
);
const firstUseOwnsToday = computed(
  () =>
    router.currentRoute.value.path === '/today' &&
    isFirstUsePrimary(store.settings.firstUse, router.currentRoute.value.query['first-use'] === 'edit'),
);
type SyncBanner = { status: 'pending' | 'conflict' | 'error'; message: string };
const syncBanner = ref<SyncBanner | null>(null);
watch(
  () => [auth.session?.user.id ?? '', store.cloudSyncStatus, store.cloudSyncMessage] as const,
  ([owner, status, message], previous) => {
    if (!owner || (previous && previous[0] !== owner)) {
      syncBanner.value = null;
      return;
    }
    if (status === 'pending' || status === 'conflict' || status === 'error') {
      syncBanner.value = { status, message };
    } else if (status !== 'syncing') {
      syncBanner.value = null;
    }
  },
  { immediate: true, flush: 'sync' },
);
let appDataLoadPromise: Promise<void> | null = null;
let stopCloudSubscription: (() => void) | undefined;
let stopEditingSubscription: (() => void) | undefined;
let cloudRefreshTimer: number | undefined;
let cloudRefreshDeferred = false;
const stopErrorMonitoring = configureErrorMonitoring(
  () => auth.session?.access_token ?? '',
  import.meta.env.VITE_ERROR_MONITORING_ENABLED === 'true',
);
const refreshCloudAfterResume = createResumeCloudRefresh(async () => {
  await reconcileCloudSnapshotAfterResume(store, auth.requiresAuth ? auth.session?.user.id : null);
});

function currentCloudRefreshState() {
  return {
    authenticated: canOpenApp.value && appDataReady.value,
    loaded: store.loaded,
    status: store.cloudSyncStatus,
  };
}

function requestAutomaticCloudRefresh(force = false) {
  flushProductTelemetry();
  if (hasUnsavedSyncEditors()) {
    cloudRefreshDeferred = true;
    return;
  }
  cloudRefreshDeferred = false;
  void refreshCloudAfterResume(currentCloudRefreshState(), force);
}

function handleWindowFocus() {
  requestAutomaticCloudRefresh();
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    handleWindowFocus();
  }
}

function handleOnline() {
  requestAutomaticCloudRefresh(true);
}

function startCloudUpdates() {
  stopCloudSubscription?.();
  stopCloudSubscription = undefined;
  if (cloudRefreshTimer !== undefined) {
    window.clearInterval(cloudRefreshTimer);
  }
  const userId = auth.requiresAuth ? auth.session?.user.id : null;
  if (userId) {
    stopCloudSubscription = subscribeToCloudSnapshot(userId, () => requestAutomaticCloudRefresh(true));
  }
  cloudRefreshTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      requestAutomaticCloudRefresh();
    }
  }, 30_000);
}

async function keepUnauthenticatedRouteAtEntry() {
  if (!auth.initialized || !auth.requiresAuth || auth.isAuthenticated || auth.recoveryRequired) {
    return;
  }
  if (router.currentRoute.value.path !== '/access') {
    await router.replace({ path: '/access', query: { mode: 'sign-in' } });
  }
}

async function openAuthenticatedEntry() {
  if (canOpenApp.value && router.currentRoute.value.path === '/access') {
    await router.replace('/today');
  }
}

onMounted(async () => {
  window.addEventListener('focus', handleWindowFocus);
  window.addEventListener('online', handleOnline);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  stopEditingSubscription = onUnsavedSyncEditorsChange((dirty) => {
    if (!dirty && cloudRefreshDeferred) {
      requestAutomaticCloudRefresh(true);
    }
  });
  await auth.init();
  if (auth.recoveryRequired && router.currentRoute.value.path !== '/password-reset') {
    await router.replace('/password-reset');
  } else {
    await keepUnauthenticatedRouteAtEntry();
  }
  if (canOpenApp.value) {
    await loadAppData();
    startCloudUpdates();
    await openAuthenticatedEntry();
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('focus', handleWindowFocus);
  window.removeEventListener('online', handleOnline);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  stopErrorMonitoring();
  stopCloudSubscription?.();
  stopEditingSubscription?.();
  if (cloudRefreshTimer !== undefined) {
    window.clearInterval(cloudRefreshTimer);
  }
});

watch(
  () => [canOpenApp.value, auth.session?.user.id ?? ''] as const,
  async ([allowed, owner], previous) => {
    if (previous && previous[1] !== owner) {
      appDataReady.value = false;
      await appDataLoadPromise;
      if (owner !== (auth.session?.user.id ?? '')) {
        return;
      }
      resetAppDataState();
      store.unload();
    }
    if (allowed) {
      await loadAppData();
      startCloudUpdates();
      await openAuthenticatedEntry();
    } else if (auth.requiresAuth) {
      stopCloudSubscription?.();
      stopCloudSubscription = undefined;
      resetAppDataState();
      store.unload();
    }
  },
);

watch(
  () => auth.recoveryRequired,
  async (required) => {
    if (required && router.currentRoute.value.path !== '/password-reset') {
      await router.replace('/password-reset');
    }
  },
);

watch(
  () => [auth.initialized, auth.requiresAuth, auth.isAuthenticated, auth.recoveryRequired, router.currentRoute.value.path] as const,
  () => void keepUnauthenticatedRouteAtEntry(),
);

async function loadAppData() {
  if (appDataReady.value && store.loaded && !effectiveLoadError.value) {
    return;
  }
  if (appDataLoadPromise) {
    return appDataLoadPromise;
  }

  appDataReady.value = false;
  appDataLoadError.value = '';
  appDataLoadingText.value = 'Загружаю записи…';
  const owner = auth.session?.user.id ?? '';
  appDataLoadPromise = (async () => {
    let retryCloudRead = false;
    try {
      const userId = auth.requiresAuth ? auth.session?.user.id : null;
      await prepareLocalCacheOwner(store, userId);
      await initializeEditorDraftTab();
      await store.load();
      if (userId) {
        appDataLoadingText.value = 'Сверяю записи с облаком…';
      }
      retryCloudRead = (await reconcileCloudSnapshotOnStartup(store, userId)) === 'retry';
      clearFirstUseFunnel();
    } catch (error) {
      console.error('Не удалось подготовить записи');
      reportClientError('APP_DATA_LOAD_FAILED');
      appDataLoadError.value = error instanceof Error ? error.message : 'Не удалось подготовить записи';
    } finally {
      loadedOwner.value = owner;
      appDataReady.value = owner === (auth.session?.user.id ?? '');
      appDataLoadPromise = null;
    }
    if (retryCloudRead && appDataReady.value) {
      requestAutomaticCloudRefresh(true);
    }
  })();

  return appDataLoadPromise;
}

async function retryLoadAppData() {
  resetAppDataState();
  store.unload();
  await loadAppData();
}

function resetAppDataState() {
  appDataReady.value = false;
  appDataLoadError.value = '';
  appDataLoadingText.value = 'Загружаю записи…';
}

async function signOut() {
  try {
    await auth.signOut();
    store.unload();
    notifyInfo('Выход выполнен');
  } catch (error) {
    notifyUnknownError(error, 'Не удалось выйти');
  }
}

type PrimaryNavigationItem = { to: string; label: string; icon: UiIconName; activePaths: string[] };

const navItems: PrimaryNavigationItem[] = [
  { to: '/today', label: 'Сегодня', icon: 'today', activePaths: ['/today', '/today/experiment'] },
  { to: '/week', label: 'Обзоры', icon: 'week', activePaths: ['/week', '/month'] },
  { to: '/trends', label: 'Динамика', icon: 'history', activePaths: ['/trends'] },
  { to: '/more', label: 'Журнал', icon: 'journal', activePaths: ['/more', '/results', '/events', '/self-reminders'] },
];

function isPrimaryNavigationItemActive(item: PrimaryNavigationItem, path: string): boolean {
  return item.activePaths.includes(path);
}
</script>

<template>
  <PasswordResetScreen v-if="auth.initialized && auth.recoveryRequired" />
  <div v-else class="app-shell">
    <header class="app-header">
      <RouterLink to="/today" class="brand" aria-label="Траектория — сегодня">
        <BrandMark />
        <span><strong>Траектория</strong><small>личный дневник</small></span>
      </RouterLink>
      <div v-if="canOpenApp && appDataReady && store.loaded && !effectiveLoadError" class="header-actions">
        <div v-if="feedbackEnabled" class="header-feedback-slot">
          <FeedbackDialog :access-token="auth.session?.access_token ?? ''" />
        </div>
        <RouterLink v-if="!auth.requiresAuth" to="/settings" class="header-settings-link" aria-label="Открыть настройки" title="Настройки">
          <span><UiIcon name="settings" /></span><strong>Настройки</strong>
        </RouterLink>
        <AccountMenu v-else :email="auth.userEmail" :loading="auth.loading" @sign-out="signOut" />
      </div>
    </header>

    <main
      class="app-main"
      :class="{
        'app-main--auth': auth.initialized && auth.requiresAuth && !auth.isAuthenticated,
        'app-main--first-use': firstUseOwnsToday,
      }"
    >
      <section v-if="!auth.initialized && auth.error" class="storage-error" role="alert">
        <span class="storage-error__mark"><UiIcon name="warning" /></span>
        <div>
          <h1>Не удалось проверить вход</h1>
          <p>Проверьте подключение к интернету и попробуйте ещё раз.</p>
          <ActionButton variant="primary" type="button" @click="auth.init()">Повторить проверку</ActionButton>
        </div>
      </section>
      <div v-else-if="!auth.initialized" class="loading-card" role="status" aria-live="polite">
        <span class="loading-card__mark" aria-hidden="true"><i></i></span>
        <strong>Проверяю доступ…</strong>
      </div>
      <section v-else-if="auth.configurationMissing" class="auth-config-error" role="alert">
        <span class="auth-config-error__mark"><UiIcon name="warning" /></span>
        <div>
          <h1>Эта сборка временно недоступна</h1>
          <p>Не удалось подключить вход. Используй основную ссылку или попробуй позже.</p>
        </div>
      </section>
      <AuthGate v-else-if="auth.requiresAuth && !auth.isAuthenticated" :initial-mode="requestedAuthMode" />
      <div v-else-if="!appDataReady" class="loading-card" role="status" aria-live="polite">
        <span class="loading-card__mark" aria-hidden="true"><i></i></span>
        <strong>{{ appDataLoadingText }}</strong>
      </div>
      <section v-else-if="effectiveLoadError" class="storage-error" role="alert">
        <span class="storage-error__mark"><UiIcon name="warning" /></span>
        <div>
          <EyebrowText tag="p">Локальное хранилище недоступно</EyebrowText>
          <h1>Записи пока не открылись</h1>
          <p>{{ effectiveLoadError }}</p>
          <ActionButton variant="primary" type="button" @click="retryLoadAppData">Повторить</ActionButton>
        </div>
      </section>
      <template v-else>
        <section v-if="orbitRequest" class="sync-banner" aria-label="Связь с Orbit">
          <div class="orbit-access">
            <strong>{{ orbitConnected ? 'Orbit подключён' : 'Подключить Orbit в этом окне?' }}</strong>
            <p>
              Окно {{ orbitRequest.origin }} {{ orbitConnected ? 'получает' : 'будет получать' }} статус записи за сегодня, название цели{{
                orbitRequest.weekly ? ', решение недели' : ''
              }}
              и даты. Текст дневника останется здесь. Связь действует до закрытия или обновления окна.
            </p>
            <ActionButton v-if="!orbitConnected" @click="allowOrbit">Разрешить до закрытия</ActionButton>
            <ActionButton variant="secondary" @click="disconnectOrbit">{{
              orbitConnected ? 'Отключить Orbit' : 'Отказаться'
            }}</ActionButton>
          </div>
        </section>
        <section v-if="syncBanner" class="sync-banner" :class="`sync-banner--${syncBanner.status}`">
          <span class="sync-banner__mark"><UiIcon name="sync" /></span>
          <div>
            <strong>Облако не обновлено</strong>
            <p>{{ syncBanner.message }}</p>
          </div>
          <ActionButton :as="RouterLink" variant="secondary" to="/settings#cloud-settings">Настройки синхронизации</ActionButton>
        </section>
        <ConsentExperience v-if="auth.session?.user.id" :key="auth.session.user.id" />
        <slot />
      </template>
    </main>

    <nav
      v-if="canOpenApp && appDataReady && store.loaded && !effectiveLoadError"
      class="bottom-nav"
      :class="{ 'bottom-nav--first-use': firstUseOwnsToday }"
      aria-label="Основная навигация"
    >
      <RouterLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="bottom-nav__item"
        :aria-label="item.label"
        :class="{ 'router-link-active': isPrimaryNavigationItemActive(item, $route.path) }"
        :aria-current="isPrimaryNavigationItemActive(item, $route.path) ? 'page' : undefined"
      >
        <span><UiIcon :name="item.icon" /></span>
        <small>{{ item.label }}</small>
      </RouterLink>
    </nav>

    <Toaster position="top-right" rich-colors close-button />
  </div>
</template>
<style scoped>
.orbit-access {
  grid-column: 1 / -1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.orbit-access button {
  margin: 8px 8px 0 0;
}
</style>

<style scoped src="@/App.css"></style>
