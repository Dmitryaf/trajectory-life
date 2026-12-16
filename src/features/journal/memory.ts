import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { addMonths } from '@/services/dates';
import { journalFeed } from './journalFeed';

const prefix = 'trajectory:memories:';
export function clearMemoryPreference(owner: string) {
  try {
    localStorage.removeItem(prefix + owner);
  } catch {
    // Deletion of an account must not depend on device preferences.
  }
}

export function useMemoryPreference(owner: () => string) {
  const preference = ref('');
  const failed = ref(false);
  const enabled = computed(() => preference.value !== 'off');
  function load() {
    failed.value = false;
    try {
      preference.value = owner() ? (localStorage.getItem(prefix + owner()) ?? '') : 'off';
    } catch {
      preference.value = 'off';
    }
  }
  function save(value: string) {
    preference.value = value;
    try {
      localStorage.setItem(prefix + owner(), value);
      failed.value = false;
    } catch {
      failed.value = true;
    }
  }
  function sync(event: StorageEvent) {
    if (event.key === prefix + owner() || !event.key) {
      load();
    }
  }
  watch(owner, load, { immediate: true, flush: 'sync' });
  onMounted(() => window.addEventListener('storage', sync));
  onBeforeUnmount(() => window.removeEventListener('storage', sync));
  return { enabled, failed, preference, save };
}

type History = Pick<Parameters<typeof journalFeed>[0], 'dailyEntries' | 'results' | 'lifeEvents'>;
export function memoryForDay(data: History, today: string) {
  // Select only real calendar matches. February never borrows a day from March.
  const dates = [12, 6, 1].map((offset) => addMonths(today, -offset).slice(0, 8) + today.slice(8));
  const matches = (entry: { date: string }) => dates.includes(entry.date);
  const entries = journalFeed({
    dailyEntries: data.dailyEntries.filter(matches),
    results: data.results.filter(matches),
    lifeEvents: data.lifeEvents.filter(matches),
    selfReminders: [],
    weeklyReviews: [],
    monthlyReviews: [],
    settings: { experimentHistory: [] },
  });
  for (const date of dates) {
    const item = entries.find((record) => record.date === date && record.type !== 'sleep' && record.title.trim());
    if (item) {
      return item;
    }
  }
  return undefined;
}
