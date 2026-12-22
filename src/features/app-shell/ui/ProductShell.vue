<script setup lang="ts">
import { appearance } from '@/shared/theme/appearance';
import ActionButton from '@/shared/ui/actions/ActionButton.vue';
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { Toaster } from 'vue-sonner';
import BrandMark from '@/shared/ui/branding/BrandMark.vue';
import UiIcon from '@/shared/ui/icons/UiIcon.vue';
import type { UiIconName } from '@/shared/ui/icons/icons';
import 'vue-sonner/style.css';
import AccountMenu from '@/features/auth/ui/AccountMenu.vue';
import AuthGate from '@/features/auth/ui/AuthGate.vue';
import StartupScreen from './StartupScreen.vue';
import { clearFirstUseFunnel } from '@/features/first-use/funnel';
import { useProductTelemetry } from '@/features/telemetry/useProductTelemetry';
import DiaryGuide from '@/features/first-use/ui/DiaryGuide.vue';
import { firstUseScreen } from '@/features/first-use/priority';
import { cloudConnection } from '@/features/sync/connection';
import { createResumeCloudRefresh } from '@/features/sync/resume';
import { prepareLocalCacheOwner, reconcileCloudSnapshotAfterResume, reconcileCloudSnapshotOnStartup } from '@/features/sync/startup';
import { hasUnsavedSyncEditors, onUnsavedSyncEditorsChange } from '@/features/sync/editing';
import { subscribeToCloudSnapshot } from '@/services/cloudSync';
import { cloudLocked, lockCloud, usesProtectedCloud } from '@/services/cloudProtection';
import UnlockDiary from '@/features/sync/ui/UnlockDiary.vue';
import { configureErrorMonitoring, reportClientError } from '@/services/errorMonitoring';
import { notifyInfo, notifyUnknownError } from '@/services/notifications';
import { useAppStore } from '@/stores/app';
import { deviceDiary } from '@/services/deviceDiary';
import { provideRegularBackups } from '@/features/backup/useRegularBackups';
import BackupNotice from '@/features/backup/ui/BackupNotice.vue';
import { initializeEditorDraftTab } from '@/model/editorDraft';
import { useAuthStore } from '@/stores/auth';
import { provideReviewReminders } from '@/features/reviews/useReviewReminders';
import { provideScheduledReminders } from '@/features/scheduled-reminders/useScheduledReminders';
import { useOrbitWeeklyDecision } from '../useOrbitWeeklyDecision';
import { usePageTurn } from '../usePageTurn';
import { useOrbitSummary } from '../useOrbitSummary';

const store = useAppStore();
const auth = useAuthStore();
const router = useRouter();
const ConsentExperience = defineAsyncComponent(() => import('@/features/telemetry/ui/ConsentExperience.vue'));
const FeedbackDialog = defineAsyncComponent(() => import('@/features/feedback/ui/FeedbackDialog.vue'));
const PasswordResetScreen = defineAsyncComponent(() => import('@/features/auth/ui/PasswordResetScreen.vue'));
const canOpenApp = computed(() => auth.initialized && auth.isAuthenticated);
const accessPaths = { 'sign-in': '/login', 'sign-up': '/register', forgot: '/forgot-password' };
const isAccessPage = computed(() => ['/access', ...Object.values(accessPaths)].includes(router.currentRoute.value.path));
const requestedAuthMode = computed(() => {
  const { path, query } = router.currentRoute.value;
  if (path === '/forgot-password') {
    return 'forgot';
  }
  if (auth.signupEnabled && (path === '/register' || (path === '/access' && query.mode === 'sign-up'))) {
    return 'sign-up';
  }
  return 'sign-in';
});
const feedbackEnabled = !deviceDiary && import.meta.env.VITE_FEEDBACK_ENABLED === 'true';
const appDataReady = ref(false);
const loadedOwner = ref('');
const appDataLoadError = ref('');
const appDataLoadingText = ref('Загружаю записи…');
const effectiveLoadError = computed(() => store.loadError || appDataLoadError.value);
const reminderOwner = computed(() => auth.session?.user.id ?? (auth.requiresAuth ? '' : 'local'));
const locked = computed(() => cloudLocked(reminderOwner.value));
watch(
  () => [auth.session?.user.id, auth.recoveryRequired] as const,
  (current, previous) => {
    if (current[0] !== previous[0] || current[1]) {
      lockCloud();
    }
  },
  { flush: 'sync' },
);
// Unlocking unmounts the form. Start reconciliation here, before any editor can open.
watch(
  locked,
  (nowLocked, previouslyLocked) => {
    if (previouslyLocked && !nowLocked && appDataReady.value && loadedOwner.value === auth.session?.user.id && canOpenApp.value) {
      void retryLoadAppData();
    }
  },
  { flush: 'sync' },
);
const reminderDataReady = computed(
  () =>
    !locked.value &&
    canOpenApp.value &&
    appDataReady.value &&
    loadedOwner.value === (auth.session?.user.id ?? '') &&
    store.loaded &&
    !effectiveLoadError.value &&
    !auth.recoveryRequired,
);
const reviewReminders = provideReviewReminders(store, reminderOwner, reminderDataReady);
provideRegularBackups(store, reminderOwner, reminderDataReady);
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
    !locked.value &&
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
    (router.currentRoute.value.query['first-use'] === 'remember' ||
      firstUseScreen(store, router.currentRoute.value.query['first-use']) !== 'day'),
);
const online = ref(navigator.onLine !== false);
const readingCloud = ref(false);
provide(cloudConnection, { online, checking: readingCloud, retry: () => requestAutomaticCloudRefresh(true) });
const syncBusy = computed(() => online.value && (store.cloudSyncStatus === 'syncing' || readingCloud.value));
const cloudLabel = computed(() => {
  if (!online.value) {
    return 'Без сети';
  }
  if (syncBusy.value) {
    return 'Синхронизация';
  }
  if (store.cloudSyncStatus === 'pending') {
    return 'Ждём связи';
  }
  if (store.cloudSyncStatus === 'synced') {
    if (import.meta.env.VITE_ENABLE_DIARY_PROTECTION === 'true' && auth.session && !deviceDiary) {
      return usesProtectedCloud(auth.session.user.id) ? 'В облаке · Защищено' : 'В облаке · Защитить';
    }
    return 'В облаке';
  }
  if (store.cloudSyncStatus === 'conflict') {
    return 'Две версии';
  }
  if (store.cloudSyncStatus === 'error') {
    return 'Ошибка связи';
  }
  return 'Облако';
});
type SyncBanner = { status: 'conflict' | 'error'; message: string };
const syncBanner = ref<SyncBanner | null>(null);
watch(
  () => [auth.session?.user.id ?? '', store.cloudSyncStatus, store.cloudSyncMessage] as const,
  ([owner, status, message], previous) => {
    if (!owner || (previous && previous[0] !== owner)) {
      syncBanner.value = null;
      return;
    }
    if (status === 'conflict' || status === 'error') {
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
  !deviceDiary && import.meta.env.VITE_ERROR_MONITORING_ENABLED === 'true',
);
const refreshCloudAfterResume = createResumeCloudRefresh(async () => {
  const timer = window.setTimeout(() => {
    readingCloud.value = true;
  }, 700);
  try {
    await reconcileCloudSnapshotAfterResume(store, auth.requiresAuth ? auth.session?.user.id : null);
  } finally {
    window.clearTimeout(timer);
    readingCloud.value = false;
  }
});

function currentCloudRefreshState() {
  return {
    authenticated: canOpenApp.value && appDataReady.value,
    loaded: store.loaded,
    status: store.cloudSyncStatus,
  };
}

function requestAutomaticCloudRefresh(force = false) {
  if (!online.value) {
    return;
  }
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

function handleOffline() {
  online.value = false;
}

function handleOnline() {
  online.value = true;
  requestAutomaticCloudRefresh(true);
}

function startCloudUpdates() {
  if (deviceDiary) {
    return;
  }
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
  const route = router.currentRoute.value;
  if (route.meta?.publicPage || route.meta?.publicLanding) {
    return;
  }
  const entry = accessPaths[requestedAuthMode.value];
  if (route.path !== entry) {
    await router.replace(entry);
  }
}

async function openAuthenticatedEntry() {
  if (canOpenApp.value && isAccessPage.value && !auth.recoveryRequired) {
    const connect = router.currentRoute.value.query.connect === 'device' && import.meta.env.VITE_ENABLE_DIARY_PROTECTION === 'true';
    await router.replace(connect ? '/settings?connect=device#cloud-settings' : '/today');
  }
}

// A tab stop can be inside the viewport but underneath a fixed control.
function keepTabStopVisible(event: KeyboardEvent) {
  if (event.key !== 'Tab' || event.altKey || event.metaKey || event.ctrlKey) {
    return;
  }
  revealFocusedControl();
}
function revealEditor(event: FocusEvent) {
  if (event.target instanceof HTMLTextAreaElement) {
    revealFocusedControl();
  }
}
function revealFocusedControl() {
  requestAnimationFrame(() => {
    const target = document.activeElement;
    if (!(target instanceof HTMLElement) || !target.closest('.app-main') || target.closest('dialog,.floating-save-button')) {
      return;
    }
    const box = target.getBoundingClientRect();
    for (const panel of document.querySelectorAll<HTMLElement>('.bottom-nav,.floating-save-button')) {
      const boundary = panel.getBoundingClientRect();
      if (!boundary.width || box.right <= boundary.left || box.left >= boundary.right) {
        continue;
      }
      const atBottom = boundary.top > window.innerHeight / 2;
      if ((atBottom && box.bottom > boundary.top - 12) || (!atBottom && box.top < boundary.bottom + 8)) {
        target.scrollIntoView({ block: 'center', behavior: 'instant', inline: 'nearest' });
        return;
      }
    }
  });
}
onMounted(async () => {
  window.addEventListener('focusin', revealEditor);
  window.addEventListener('keydown', keepTabStopVisible);
  window.addEventListener('resize', revealFocusedControl);
  window.addEventListener('focus', handleWindowFocus);
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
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
  lockCloud();
  window.removeEventListener('focusin', revealEditor);
  window.removeEventListener('keydown', keepTabStopVisible);
  window.removeEventListener('resize', revealFocusedControl);
  window.removeEventListener('focus', handleWindowFocus);
  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);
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
  () => {
    if (canOpenApp.value && appDataReady.value) {
      void openAuthenticatedEntry();
    } else {
      void keepUnauthenticatedRouteAtEntry();
    }
  },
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
  { to: '/today', label: 'Сегодня', icon: 'today', activePaths: ['/today'] },
  { to: '/course', label: 'Ориентиры', icon: 'goal', activePaths: ['/course', '/today/experiment', '/self-reminders'] },
  { to: '/more', label: 'Моя история', icon: 'history', activePaths: ['/more', '/trends', '/results', '/events', '/week', '/month'] },
];

usePageTurn(router, (path) => navItems.find((item) => isPrimaryNavigationItemActive(item, path))?.to);

function isPrimaryNavigationItemActive(item: PrimaryNavigationItem, path: string): boolean {
  return item.activePaths.includes(path);
}
</script>

<template>
  <PasswordResetScreen v-if="auth.initialized && auth.recoveryRequired" />
  <div v-else class="app-shell">
    <header class="app-header">
      <div class="brand">
        <RouterLink
          class="brand-home"
          :to="canOpenApp ? '/today' : '/'"
          :aria-label="canOpenApp ? 'Траектория — сегодня' : 'Траектория — на главную'"
        >
          <BrandMark />
          <span><strong>Траектория</strong><small v-if="!canOpenApp || (!deviceDiary && !auth.session)">личный дневник</small></span>
        </RouterLink>
        <RouterLink
          v-if="deviceDiary && canOpenApp"
          class="local-status"
          to="/settings#backup-settings"
          aria-label="В браузере — хранение и резервные копии"
          >В браузере</RouterLink
        >
        <RouterLink
          v-else-if="auth.session && canOpenApp && !locked && appDataReady && store.loaded && !effectiveLoadError"
          class="local-status cloud-status"
          to="/settings#cloud-settings"
          :aria-label="cloudLabel + '. Настройки синхронизации'"
          :title="online ? store.cloudSyncMessage : 'Без сети. Сверим записи после подключения.'"
        >
          <span v-if="syncBusy" class="cloud-spinner" aria-hidden="true"></span>{{ cloudLabel }}
        </RouterLink>
      </div>
      <RouterLink v-if="!canOpenApp && auth.initialized" class="auth-home" to="/">На главную</RouterLink>
      <div v-if="!locked && canOpenApp && appDataReady && store.loaded && !effectiveLoadError" class="header-actions">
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
      <StartupScreen
        v-if="!auth.initialized && auth.error"
        failure="Не удалось проверить вход"
        message="Проверьте подключение к интернету и попробуйте ещё раз."
      >
        <template #action>
          <ActionButton variant="primary" type="button" @click="auth.init()">Повторить проверку</ActionButton>
        </template>
      </StartupScreen>
      <StartupScreen v-else-if="!auth.initialized" message="Проверяю доступ…" />
      <StartupScreen
        v-else-if="auth.configurationMissing"
        failure="Эта сборка временно недоступна"
        message="Не удалось подключить вход. Откройте дневник по основной ссылке или попробуйте позже."
      />
      <AuthGate
        v-else-if="auth.requiresAuth && !auth.isAuthenticated"
        :initial-mode="requestedAuthMode"
        @navigate="
          router.push({
            path: accessPaths[$event],
            query: router.currentRoute.value.query.connect === 'device' ? { connect: 'device' } : {},
          })
        "
      />
      <StartupScreen v-else-if="!appDataReady" :message="appDataLoadingText" />
      <UnlockDiary v-else-if="locked" :key="reminderOwner" :owner="reminderOwner" @exit="signOut" />
      <StartupScreen
        v-else-if="effectiveLoadError"
        label="Локальное хранилище недоступно"
        failure="Записи пока не открылись"
        :message="effectiveLoadError"
      >
        <template #action>
          <ActionButton variant="primary" type="button" @click="retryLoadAppData">Повторить</ActionButton>
        </template>
      </StartupScreen>
      <template v-else>
        <section v-if="orbitRequest" class="sync-banner" aria-label="Связь с Orbit">
          <div class="orbit-access">
            <strong>{{ orbitConnected ? 'Orbit подключён' : 'Подключить Orbit в этом окне?' }}</strong>
            <p>
              Окно {{ orbitRequest.origin }} {{ orbitConnected ? 'получает' : 'будет получать' }}
              <template v-if="orbitRequest.daily && orbitRequest.weekly"
                >статус записи за сегодня, название цели, решение недели и даты.</template
              >
              <template v-else-if="orbitRequest.daily">статус записи за сегодня, название цели и дату.</template>
              <template v-else>только решение недели и даты обзора.</template>
              Текст дневника останется здесь. Связь действует до закрытия или обновления окна.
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
            <strong>{{ syncBanner.status === 'conflict' ? 'Нужно выбрать версию дневника' : 'Не удалось обновить облако' }}</strong>
            <p>{{ syncBanner.message }}</p>
          </div>
          <ActionButton :as="RouterLink" variant="secondary" to="/settings#cloud-settings">Настройки синхронизации</ActionButton>
        </section>
        <ConsentExperience v-if="auth.session?.user.id" :key="auth.session.user.id" />
        <DiaryGuide v-if="!firstUseOwnsToday" :key="reminderOwner" />
        <BackupNotice v-if="router.currentRoute.value.path === '/today' && !firstUseOwnsToday" />
        <slot />
      </template>
    </main>

    <nav
      v-if="!locked && canOpenApp && appDataReady && store.loaded && !effectiveLoadError"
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
        <i :data-bookmark="item.to" aria-hidden="true"></i>
      </RouterLink>
    </nav>

    <Toaster :theme="appearance" position="top-right" rich-colors close-button />
  </div>
</template>
<style scoped>
.brand {
  position: relative;
}
.brand .brand-home {
  display: flex;
  align-items: center;
  gap: inherit;
  color: inherit;
  text-decoration: none;
}
.brand:has(.local-status) strong {
  padding-bottom: 20px;
}
.brand .local-status {
  position: absolute;
  bottom: -2px;
  right: 0;
  min-width: 100px;
  text-align: right;
  font-size: 12px;
  line-height: 24px;
  color: var(--desk-leaf);
  font-weight: 650;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.brand .cloud-status {
  min-width: 0;
  white-space: nowrap;
  font-size: 11px;
}
.cloud-spinner {
  display: inline-block;
  vertical-align: middle;
  width: 10px;
  height: 10px;
  margin-right: 4px;
  border: 1.5px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
}
@media (prefers-reduced-motion: no-preference) {
  .cloud-spinner {
    animation: cloud-turn 1s linear infinite;
  }
  @keyframes cloud-turn {
    to {
      transform: rotate(1turn);
    }
  }
}
.orbit-access {
  grid-column: 1 / -1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.orbit-access button {
  margin: 8px 8px 0 0;
}
.auth-home {
  color: var(--brand-strong);
  font-weight: 700;
  padding-block: 12px;
  white-space: nowrap;
  font-size: 0.91rem;
}
</style>

<style scoped src="@/App.css"></style>
