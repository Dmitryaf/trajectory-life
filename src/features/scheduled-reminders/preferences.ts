export const reminderKinds = ['decision', 'principle', 'week', 'month'] as const;
export type ReminderKind = (typeof reminderKinds)[number];
export type ReminderSchedule = { enabled: boolean; time: string };
export type ReminderPreferences = {
  schedules: Record<ReminderKind, ReminderSchedule>;
  decisionDay: number;
  principleId: string;
  sound: boolean;
  pushSound: boolean;
  deviceId: string;
};

const storagePrefix = 'trajectory:scheduled-reminders:v1:';

export function defaultReminderPreferences(): ReminderPreferences {
  return {
    schedules: {
      decision: { enabled: false, time: '09:00' },
      principle: { enabled: false, time: '09:00' },
      week: { enabled: false, time: '18:00' },
      month: { enabled: false, time: '18:00' },
    },
    decisionDay: 3,
    principleId: '',
    sound: false,
    pushSound: false,
    deviceId: '',
  };
}

export function validReminderTime(time: unknown): time is string {
  return typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function readReminderPreferences(owner: string): ReminderPreferences {
  const preferences = defaultReminderPreferences();
  if (!owner) {
    return preferences;
  }
  try {
    const saved: Partial<ReminderPreferences> | null = JSON.parse(localStorage.getItem(storagePrefix + owner) ?? 'null');
    if (!saved) {
      return preferences;
    }
    for (const kind of reminderKinds) {
      const schedule = saved.schedules?.[kind];
      if (validReminderTime(schedule?.time)) {
        preferences.schedules[kind] = { enabled: schedule.enabled === true, time: schedule.time };
      }
    }
    const day = saved.decisionDay ?? 0;
    return {
      ...preferences,
      decisionDay: Number.isInteger(day) && day >= 1 && day <= 7 ? day : preferences.decisionDay,
      principleId: typeof saved.principleId === 'string' ? saved.principleId : '',
      sound: saved.sound === true,
      pushSound: saved.pushSound === true,
      deviceId: typeof saved.deviceId === 'string' && /^[a-f\d-]{36}$/.test(saved.deviceId) ? saved.deviceId : '',
    };
  } catch {
    return preferences;
  }
}

export function writeReminderPreferences(owner: string, preferences: ReminderPreferences) {
  localStorage.setItem(storagePrefix + owner, JSON.stringify(preferences));
}

export function removeReminderPreferences(owner: string) {
  try {
    localStorage.removeItem(storagePrefix + owner);
    localStorage.removeItem(storagePrefix + owner + ':last-sound');
    localStorage.removeItem(storagePrefix + owner + ':hidden-principle');
    window.dispatchEvent(new Event('trajectory:reminder-preferences'));
  } catch {
    // Browser storage can be unavailable even after a successful account operation.
  }
}

export function isReminderPreferenceChange(event: StorageEvent, owner: string) {
  return event.key === null || event.key === storagePrefix + owner;
}

export function readReminderDay(owner: string, type: 'last-sound' | 'hidden-principle') {
  try {
    return localStorage.getItem(`${storagePrefix}${owner}:${type}`) ?? '';
  } catch {
    return '';
  }
}

export function writeReminderDay(owner: string, type: 'last-sound' | 'hidden-principle', value: string) {
  try {
    localStorage.setItem(`${storagePrefix}${owner}:${type}`, value);
  } catch {
    // The current tab still keeps the latest state.
  }
}

export function dueReminderKinds(preferences: ReminderPreferences, now: Date) {
  const weekday = now.getDay() || 7;
  const monthEnd = now.getDate() === new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const scheduledDays: Record<ReminderKind, boolean> = {
    decision: preferences.decisionDay === weekday,
    principle: Boolean(preferences.principleId),
    week: weekday === 7,
    month: monthEnd,
  };
  const nowMinute = now.getHours() * 60 + now.getMinutes();
  return reminderKinds.filter((kind) => {
    const { enabled, time } = preferences.schedules[kind];
    const [hour, minute] = time.split(':').map(Number);
    const minutesSince = nowMinute - hour * 60 - minute;
    return enabled && scheduledDays[kind] && minutesSince >= 0 && minutesSince < 5;
  });
}
