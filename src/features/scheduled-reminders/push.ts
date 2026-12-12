import { getSupabaseClient } from '@/services/cloudSync';
import type { DismissedReviews } from '@/features/reviews/reminders';
import { readReminderPreferences, removeReminderPreferences, type ReminderPreferences } from './preferences';

export function pushSupport() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function fetchPushPublicKey() {
  const { data, error } = await getSupabaseClient().from('reminder_push_configuration').select('public_key').maybeSingle();
  return !error && typeof data?.public_key === 'string' ? data.public_key : '';
}

export async function enableDevicePush(vapidKey: string) {
  if (!pushSupport() || !vapidKey) {
    throw new Error('Фоновые уведомления недоступны на этом устройстве.');
  }
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('Разрешите уведомления в настройках браузера или приложения.');
  }
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active) {
    throw new Error('Обновите страницу и попробуйте включить уведомления ещё раз.');
  }
  return (
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidKey }))
  );
}

export async function saveDevicePush(
  owner: string,
  preferences: ReminderPreferences,
  dismissed: DismissedReviews,
  subscription?: PushSubscription,
) {
  const table = getSupabaseClient().from('reminder_push_devices');
  const values = {
    schedules: preferences.schedules,
    decision_day: preferences.decisionDay,
    principle_id: preferences.principleId || null,
    sound: preferences.pushSound,
    dismissed,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  };
  if (subscription) {
    const data = subscription.toJSON();
    const { error } = await table.insert({
      ...values,
      user_id: owner,
      id: preferences.deviceId,
      endpoint: subscription.endpoint,
      auth_key: data.keys?.auth,
      public_key: data.keys?.p256dh,
    });
    if (error) {
      throw new Error('Не удалось подключить фоновые уведомления. Попробуйте ещё раз.');
    }
    return;
  }
  const { data, error } = await table.update(values).eq('id', preferences.deviceId).eq('user_id', owner).select('id').maybeSingle();
  if (error || !data) {
    throw new Error('Не удалось обновить настройки фоновых уведомлений. Проверьте подключение.');
  }
}

export async function updatePushDismissals(owner: string, deviceId: string, dismissed: DismissedReviews) {
  const { error } = await getSupabaseClient().from('reminder_push_devices').update({ dismissed }).eq('id', deviceId).eq('user_id', owner);
  return !error;
}

export async function disableDevicePush(owner: string, deviceId: string) {
  const browserStopped = unsubscribeBrowserPush().then(
    () => true,
    () => false,
  );
  const table = getSupabaseClient().from('reminder_push_devices');
  const { error } = await table.delete().eq('id', deviceId).eq('user_id', owner);
  if (!(await browserStopped) && error) {
    throw new Error('Не удалось отключить фоновые уведомления. Проверьте подключение.');
  }
}

export async function unsubscribeBrowserPush() {
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  await subscription?.unsubscribe();
}

export async function clearDeviceReminders(owner: string) {
  const { deviceId } = readReminderPreferences(owner);
  if (deviceId) {
    await disableDevicePush(owner, deviceId).catch(() => unsubscribeBrowserPush().catch(() => undefined));
  }
  removeReminderPreferences(owner);
}
