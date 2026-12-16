// @vitest-environment happy-dom

import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import { afterEach, expect, it, vi } from 'vitest';
import { defaultReminderPreferences, readReminderPreferences, writeReminderPreferences } from '@/features/scheduled-reminders/preferences';
import { provideScheduledReminders } from '@/features/scheduled-reminders/useScheduledReminders';
import { checkCloudFormat } from '@/services/cloudProtection';
import * as push from '@/features/scheduled-reminders/push';
import { createStore } from '../helpers/viewScenario';

function scenario() {
  const { store } = createStore();
  const owner = ref('first');
  let settings!: ReturnType<typeof provideScheduledReminders>['settings'];
  mount({
    setup() {
      settings = provideScheduledReminders(store, owner, ref(true), ref([]), ref({})).settings;
      return () => null;
    },
  });
  return { owner, settings };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('keeps the in-app schedule but never sends it after the cloud diary becomes protected', async () => {
  const send = vi.spyOn(push, 'saveDevicePush');
  const subscribe = vi.spyOn(push, 'enableDevicePush');
  const previous = { ...defaultReminderPreferences(), deviceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', pushSound: true };
  previous.schedules.week.enabled = true;
  writeReminderPreferences('protected-account', previous);
  const { owner, settings } = scenario();
  owner.value = 'protected-account';
  expect(settings.background.value).toBe(true);
  settings.draft.value.schedules.week.time = '11:42';
  expect(() => checkCloudFormat(owner.value, { format: 'trajectory-encrypted-v1' })).toThrow();
  expect(settings.background.value).toBe(false);
  expect(settings.draft.value.deviceId).toBe('');
  expect(settings.draft.value.schedules.week).toEqual({ enabled: true, time: '11:42' });
  await settings.save();
  expect(readReminderPreferences(owner.value).schedules.week).toEqual({ enabled: true, time: '11:42' });
  expect(send).not.toHaveBeenCalled();
  expect(subscribe).not.toHaveBeenCalled();
});

it('keeps unsaved schedules private to their owner and warns only while there are changes', async () => {
  const { owner, settings } = scenario();
  const warn = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  settings.draft.value.schedules.week.enabled = true;
  await nextTick();
  expect(warn()).toBe(true);
  expect(readReminderPreferences('first').schedules.week.enabled).toBe(false);
  await settings.save();
  expect(settings.status.value).toBe('Настройки сохранены.');
  expect(warn()).toBe(false);
  settings.draft.value.principleId = 'private-selection';
  expect(settings.status.value).toBe('');
  owner.value = 'second';
  expect(settings.draft.value).toEqual(defaultReminderPreferences());
  owner.value = 'first';
  expect(settings.draft.value.schedules.week.enabled).toBe(true);
  expect(settings.draft.value.principleId).toBe('');
});

it('keeps unsaved input when another tab changes the schedule until the saved version is requested', async () => {
  const { settings } = scenario();
  settings.draft.value.schedules.week.time = '15:20';
  const latest = defaultReminderPreferences();
  latest.schedules.week.time = '17:00';
  writeReminderPreferences('first', latest);
  window.dispatchEvent(new StorageEvent('storage', { key: localStorage.key(0), newValue: JSON.stringify(latest) }));
  expect(settings.conflict.value).toBe(true);
  expect(settings.draft.value.schedules.week.time).toBe('15:20');
  await settings.save();
  expect(readReminderPreferences('first')).toEqual(latest);
  settings.reset();
  expect(settings.draft.value).toEqual(latest);
  expect(settings.dirty.value).toBe(false);
});

it('does not confirm a failed save and allows retrying', async () => {
  const { settings } = scenario();
  settings.draft.value.sound = true;
  vi.stubGlobal('localStorage', {
    setItem() {
      throw new Error('Storage unavailable');
    },
  });
  await settings.save();
  expect(settings.status.value).toBe('');
  expect(settings.error.value).toContain('Браузер не смог сохранить');
  expect(settings.dirty.value).toBe(true);
  vi.unstubAllGlobals();
  await settings.save();
  expect(settings.error.value).toBe('');
  expect(readReminderPreferences('first').sound).toBe(true);
});
