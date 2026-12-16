import { computed, inject, onBeforeUnmount, onMounted, provide, ref, watch, type InjectionKey, type Ref } from 'vue';
import { activeReminders } from '@/features/self-reminders/collection';
import { weeklyDecisionText } from '@/features/reviews/decisionText';
import { readDismissedReviews, type DismissedReviews, type ReviewReminder } from '@/features/reviews/reminders';
import { addDays, startOfWeek, toDateKey } from '@/services/dates';
import { observeProtectionChange, usesProtectedCloud } from '@/services/cloudProtection';
import type { useAppStore } from '@/stores/app';
import {
  defaultReminderPreferences,
  dueReminderKinds,
  isReminderPreferenceChange,
  readReminderDay,
  readReminderPreferences,
  writeReminderDay,
  writeReminderPreferences,
  type ReminderPreferences,
} from './preferences';
import {
  disableDevicePush,
  enableDevicePush,
  fetchPushPublicKey,
  pushSupport,
  saveDevicePush,
  unsubscribeBrowserPush,
  updatePushDismissals,
} from './push';
import { playReminderSound, reminderSoundReady, unlockReminderSound } from './sound';
import { useReminderSettingsDraft } from './useReminderSettingsDraft';

const reminderKey: InjectionKey<ReturnType<typeof provideScheduledReminders>> = Symbol('scheduled-reminders');

export function provideScheduledReminders(
  store: ReturnType<typeof useAppStore>,
  owner: Readonly<Ref<string>>,
  ready: Readonly<Ref<boolean>>,
  reviews: Readonly<Ref<ReviewReminder[]>>,
  dismissed: Readonly<Ref<DismissedReviews>>,
) {
  const preferences = ref(defaultReminderPreferences());
  const now = ref(new Date());
  const hiddenPrinciple = ref('');
  const playedDay = ref('');
  const pushPublicKey = ref('');
  const inAppOnly = computed(() => usesProtectedCloud(owner.value));
  const supported = computed(() => !inAppOnly.value && Boolean(pushPublicKey.value));
  const principles = computed(() => (ready.value ? activeReminders(store.selfReminders, 'principle') : []));
  const principle = computed(() => principles.value.find((row) => row.id === preferences.value.principleId));
  const unavailableDismissal = ref(false);
  const settings = useReminderSettingsDraft(preferences, save);

  function load() {
    preferences.value = readReminderPreferences(owner.value);
    if (inAppOnly.value) {
      preferences.value.deviceId = '';
      preferences.value.pushSound = false;
    }
    settings.reset();
    hiddenPrinciple.value = readReminderDay(owner.value, 'hidden-principle');
    playedDay.value = readReminderDay(owner.value, 'last-sound');
  }
  watch(
    owner,
    (value, previous) => {
      if (previous && value !== previous && preferences.value.deviceId) {
        const oldPreferences = { ...preferences.value, deviceId: '' };
        try {
          writeReminderPreferences(previous, oldPreferences);
        } catch {
          // Ending a session takes precedence over saving browser preferences.
        }
        void unsubscribeBrowserPush().catch(() => undefined);
      }
      unavailableDismissal.value = false;
      pushPublicKey.value = '';
      load();
    },
    { immediate: true, flush: 'sync' },
  );

  watch(
    inAppOnly,
    (restricted) => {
      if (!restricted) {
        return;
      }
      pushPublicKey.value = '';
      preferences.value.deviceId = settings.draft.value.deviceId = '';
      preferences.value.pushSound = settings.draft.value.pushSound = false;
      settings.background.value = false;
    },
    { flush: 'sync' },
  );

  function onStorage(event: StorageEvent) {
    observeProtectionChange(event);
    if (isReminderPreferenceChange(event, owner.value)) {
      if (event.newValue && settings.dirty.value) {
        const latest = readReminderPreferences(owner.value);
        if (JSON.stringify(latest) !== JSON.stringify(preferences.value)) {
          preferences.value = latest;
          settings.conflict.value = settings.dirty.value;
        }
        return;
      }
      load();
    }
  }

  async function refreshPushAvailability() {
    const currentOwner = owner.value;
    if (!currentOwner || currentOwner === 'local' || inAppOnly.value || !pushSupport()) {
      return;
    }
    const key = await fetchPushPublicKey().catch(() => '');
    if (owner.value === currentOwner && !inAppOnly.value) {
      pushPublicKey.value = key;
    }
  }

  async function save(next: ReminderPreferences, background: boolean) {
    const currentOwner = owner.value;
    if (!currentOwner) {
      throw new Error('Войдите в аккаунт или откройте локальный дневник.');
    }
    try {
      writeReminderPreferences(currentOwner, preferences.value);
    } catch {
      throw new Error('Браузер не смог сохранить настройки на этом устройстве.');
    }
    const saved = structuredClone(next);
    try {
      if (usesProtectedCloud(currentOwner)) {
        saved.deviceId = '';
        saved.pushSound = false;
      } else if (background && !saved.deviceId) {
        const subscription = await enableDevicePush(pushPublicKey.value);
        saved.deviceId = crypto.randomUUID();
        try {
          if (currentOwner !== owner.value || usesProtectedCloud(currentOwner)) {
            throw new Error('Аккаунт изменился. Откройте настройки заново.');
          }
          await saveDevicePush(currentOwner, saved, dismissed.value, subscription);
        } catch (error) {
          await unsubscribeBrowserPush().catch(() => undefined);
          throw error;
        }
      } else if (background) {
        await saveDevicePush(currentOwner, saved, dismissed.value);
      } else if (saved.deviceId) {
        await disableDevicePush(currentOwner, saved.deviceId);
        saved.deviceId = '';
      }
      if (usesProtectedCloud(currentOwner)) {
        saved.deviceId = '';
        saved.pushSound = false;
      }
      writeReminderPreferences(currentOwner, saved);
      if (currentOwner === owner.value) {
        preferences.value = saved;
      }
      unavailableDismissal.value = false;
    } finally {
      if (currentOwner !== owner.value && saved.deviceId) {
        await unsubscribeBrowserPush().catch(() => undefined);
        writeReminderPreferences(currentOwner, { ...saved, deviceId: '' });
      }
    }
  }

  const today = computed(() => toDateKey(now.value));
  const scheduled = computed(() => dueReminderKinds(preferences.value, now.value));
  const showMorningPrinciple = computed(
    () =>
      preferences.value.schedules.principle.enabled &&
      now.value.getHours() >= 5 &&
      now.value.getHours() < 12 &&
      hiddenPrinciple.value !== today.value,
  );
  const showSelectedPrinciple = computed(
    () => showMorningPrinciple.value || (hiddenPrinciple.value !== today.value && scheduled.value.includes('principle')),
  );

  function hidePrinciple() {
    hiddenPrinciple.value = today.value;
    writeReminderDay(owner.value, 'hidden-principle', today.value);
  }

  function hasCurrentDecision() {
    const review = store.reviewByWeek(addDays(startOfWeek(today.value), -7));
    return Boolean(weeklyDecisionText(review) || review?.ifThenPlan.trim());
  }

  async function playIfDue() {
    if (!ready.value || !preferences.value.sound || !reminderSoundReady() || document.visibilityState !== 'visible') {
      return;
    }
    if (preferences.value.deviceId && preferences.value.pushSound) {
      return;
    }
    const active: Record<string, boolean> = {
      decision: hasCurrentDecision(),
      principle: Boolean(principle.value),
      week: reviews.value.some((review) => review.period === 'week' && review.start === startOfWeek(today.value)),
      month: reviews.value.some((review) => review.period === 'month' && review.start === today.value.slice(0, 7) + '-01'),
    };
    const due = scheduled.value.filter((kind) => active[kind]);
    if (!due.length) {
      return;
    }
    const currentOwner = owner.value;
    const day = today.value;
    const play = async () => {
      if (currentOwner !== owner.value || !preferences.value.sound || document.visibilityState !== 'visible') {
        return;
      }
      const last = readReminderDay(currentOwner, 'last-sound') || playedDay.value;
      const played = last.startsWith(day + ':') ? last.split(':')[1].split(',') : [];
      if (due.every((kind) => played.includes(kind))) {
        return;
      }
      if (await playReminderSound()) {
        playedDay.value = day + ':' + [...new Set([...played, ...due])].join(',');
        writeReminderDay(currentOwner, 'last-sound', playedDay.value);
      }
    };
    if (navigator.locks) {
      await navigator.locks.request('trajectory-reminder-sound:' + currentOwner, play);
    } else {
      await play();
    }
  }

  let dismissUpdate: Promise<void> = Promise.resolve();
  function syncDismissed() {
    const currentOwner = owner.value;
    const device = preferences.value.deviceId;
    if (!ready.value || !device || inAppOnly.value) {
      return;
    }
    dismissUpdate = dismissUpdate.then(async () => {
      if (owner.value !== currentOwner || preferences.value.deviceId !== device || usesProtectedCloud(currentOwner)) {
        return;
      }
      unavailableDismissal.value = !(await updatePushDismissals(currentOwner, device, readDismissedReviews(currentOwner)).catch(
        () => false,
      ));
    });
  }
  watch(dismissed, syncDismissed);
  function refresh() {
    now.value = new Date();
    if (unavailableDismissal.value) {
      syncDismissed();
    }
    void playIfDue().catch(() => undefined);
  }
  function onGesture() {
    if (preferences.value.sound && !reminderSoundReady()) {
      unlockReminderSound();
    }
  }
  let timer: ReturnType<typeof setInterval> | undefined;
  onMounted(() => {
    timer = setInterval(refresh, 15_000);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('storage', onStorage);
    window.addEventListener('trajectory:reminder-preferences', load);
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('click', onGesture, { capture: true });
    document.addEventListener('keydown', onGesture, { capture: true });
  });
  onBeforeUnmount(() => {
    clearInterval(timer);
    window.removeEventListener('focus', refresh);
    window.removeEventListener('online', refresh);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('trajectory:reminder-preferences', load);
    document.removeEventListener('visibilitychange', refresh);
    document.removeEventListener('click', onGesture, { capture: true });
    document.removeEventListener('keydown', onGesture, { capture: true });
  });
  const context = {
    owner,
    settings,
    principles,
    principle,
    showSelectedPrinciple,
    hidePrinciple,
    inAppOnly,
    supported,
    refreshPushAvailability,
  };
  provide(reminderKey, context);
  return context;
}

export function useScheduledReminders() {
  return inject(reminderKey, null);
}
