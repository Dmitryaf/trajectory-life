import { installAppearance } from './shared/theme/appearance';
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import AccessView from './views/AccessView.vue';
import { installAuthenticatedLandingRedirect } from './features/auth/publicEntry';
import { observePublicPageUpdates } from './features/pwa/publicUpdates';
import { hasUnsavedSyncEditors } from './features/sync/editing';
import { devicePath } from './services/deviceDiary';

installAppearance();

const preloadRecoveryKey = 'trajectory:preload-recovery';
let startupComplete = false;

window.addEventListener('vite:preloadError', (event) => {
  // Let the startup screen handle rejected imports, including missing shell styles.
  if (startupComplete) {
    event.preventDefault();
  }
  if (!navigator.onLine || hasUnsavedSyncEditors()) {
    return;
  }
  try {
    if (window.sessionStorage.getItem(preloadRecoveryKey)) {
      return;
    }
    window.sessionStorage.setItem(preloadRecoveryKey, '1');
    window.location.reload();
  } catch {
    // The startup screen remains usable when browser storage is unavailable.
  }
});

let productPwaRuntime: Promise<void> | undefined;

function startProductPwaRuntime(): Promise<void> {
  productPwaRuntime ??= Promise.all([import('virtual:pwa-register'), import('./features/pwa/installation')]).then(
    ([{ registerSW }, { initPwaInstallation }]) => {
      initPwaInstallation();
      registerSW({ immediate: true, onNeedReload: publicUpdates?.onUpdate });
    },
  );
  return productPwaRuntime;
}

const router = createRouter({
  history: createWebHistory(devicePath ? '/device/' : '/'),
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition && to.path === '/trends' && to.query.month) {
      return false;
    }
    if (to.path === '/trends' && from.path === to.path && from.query.month && to.query.month) {
      return savedPosition ?? false;
    }
    if (to.path === '/self-reminders' && from.path === to.path && !to.query.entry) {
      return savedPosition ?? false;
    }
    if (to.hash) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // A focused editor must not keep scrolling under the caret while the user types.
      const editor = to.path === '/today' && ['#day-note', '#sleep-note', '#write-today'].includes(to.hash);
      return { el: to.hash, top: 88, behavior: reduced || editor ? 'instant' : 'smooth' };
    }
    return { top: 0 };
  },
  routes: [
    { path: '/', component: () => import('./views/LandingView.vue'), meta: { title: 'Личная картина времени', publicLanding: true } },
    {
      path: '/privacy',
      component: () => import('./views/PrivacyView.vue'),
      meta: { title: 'Приватность и защита данных', publicPage: true },
    },
    {
      path: '/data-policy',
      component: () => import('./views/DataPolicyView.vue'),
      meta: { title: 'Политика конфиденциальности', publicPage: true },
    },
    {
      path: '/terms',
      component: () => import('./views/TermsOfUseView.vue'),
      meta: { title: 'Условия использования', publicPage: true },
    },
    { path: '/login', component: AccessView, meta: { title: 'Вход' } },
    { path: '/register', component: AccessView, meta: { title: 'Регистрация' } },
    { path: '/forgot-password', component: AccessView, meta: { title: 'Восстановление доступа' } },
    { path: '/access', component: AccessView, meta: { title: 'Вход' } },
    {
      path: '/today',
      component: () => import('./views/TodayView.vue'),
      props: (route) => ({
        initialHash: route.hash,
        firstUseMode: typeof route.query['first-use'] === 'string' ? route.query['first-use'] : '',
      }),
      meta: { title: 'Сегодня' },
    },
    { path: '/course', component: () => import('./views/CourseView.vue'), meta: { title: 'Мои ориентиры' } },
    { path: '/today/experiment', component: () => import('./views/ExperimentView.vue'), meta: { title: 'Личный эксперимент' } },
    { path: '/results', component: () => import('./views/ResultsView.vue'), meta: { title: 'Итоги' } },
    { path: '/events', component: () => import('./views/EventsView.vue'), meta: { title: 'События' } },
    {
      path: '/week',
      component: () => import('./views/WeekView.vue'),
      props: (route) => ({ initialWeek: typeof route.query.week === 'string' ? route.query.week : '', initialHash: route.hash }),
      meta: { title: 'Неделя' },
    },
    {
      path: '/month',
      component: () => import('./views/MonthView.vue'),
      props: (route) => ({ initialMonth: typeof route.query.month === 'string' ? route.query.month : '' }),
      meta: { title: 'Месяц' },
    },
    {
      path: '/trends',
      component: () => import('./views/TrendsView.vue'),
      props: (route) => ({ initialHash: route.hash, month: typeof route.query.month === 'string' ? route.query.month : '' }),
      meta: { title: 'Наблюдения' },
    },
    {
      path: '/more',
      component: () => import('./views/MoreView.vue'),
      meta: { title: 'Моя история' },
    },
    { path: '/self-reminders', component: () => import('./views/SelfRemindersView.vue'), meta: { title: 'Принципы и вопросы' } },
    {
      path: '/settings',
      component: () => import('./views/SettingsView.vue'),
      props: (route) => ({ initialHash: route.hash }),
      meta: { title: 'Настройки' },
    },
    { path: '/install', component: () => import('./views/InstallView.vue'), meta: { title: 'Установка на телефон' } },
    { path: '/password-reset', component: () => import('./views/PasswordResetView.vue'), meta: { title: 'Новый пароль' } },
    { path: '/:pathMatch(.*)*', component: () => import('./views/NotFoundView.vue'), meta: { title: 'Страница не найдена' } },
  ],
});

router.beforeEach((to) => {
  if (to.path === '/more' && typeof to.query.month === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(to.query.month)) {
    return { path: '/trends', query: to.query, hash: to.hash, replace: true };
  }
  if (to.path !== '/settings' || to.query['password-recovery'] === '1') {
    return;
  }
  switch (to.hash) {
    case '#experiment-settings':
    case '#experiment-settings-group':
      return '/today/experiment';
    case '#analysis-settings':
      return '/trends#analysis-settings';
    case '#install-settings':
      return '/install';
  }
});

if (devicePath || import.meta.env.MODE === 'native') {
  router.beforeEach((to) => (to.path === '/' && !to.hash ? '/today' : true));
} else {
  installAuthenticatedLandingRedirect(router);
}

const publicUpdates =
  import.meta.env.MODE === 'native'
    ? undefined
    : observePublicPageUpdates(() => {
        const meta = router.currentRoute.value.meta;
        return meta.publicLanding === true || meta.publicPage === true;
      });

router.afterEach((to) => {
  document.title = to.meta.publicLanding
    ? 'Траектория — личный дневник онлайн с обзорами недели и месяца'
    : `${String(to.meta.title)} · Траектория`;
  const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (to.meta.publicLanding) {
    robots?.remove();
    if (!document.querySelector('link[rel="canonical"]')) {
      const canonical = document.createElement('link');
      canonical.rel = 'canonical';
      canonical.href = 'https://trajectory-life.ru/';
      document.head.append(canonical);
    }
  } else {
    if (!robots) {
      const tag = document.createElement('meta');
      tag.name = 'robots';
      tag.content = 'noindex';
      document.head.append(tag);
    }
    document.querySelectorAll('link[rel="canonical"],script[type="application/ld+json"]').forEach((node) => node.remove());
  }
  if (!publicUpdates) {
    return;
  }
  if (!to.meta.publicLanding && !to.meta.publicPage) {
    void startProductPwaRuntime();
  } else {
    publicUpdates.check();
  }
});

function finishStartup() {
  startupComplete = true;
  try {
    window.sessionStorage.removeItem(preloadRecoveryKey);
  } catch {
    // Storage access is optional for rendering the application.
  }
}

const app = createApp(App, { onReady: finishStartup }).use(createPinia()).use(router);

export async function mountApplication() {
  await router.isReady();
  app.mount('#app');
}
