import { computed, ref, watch } from 'vue';

type Preference = 'system' | 'light' | 'dark';
const key = 'trajectory:appearance';
const dark = ref(false);
export const preference = ref<Preference>('system');
export const themeSaved = ref(true);
export const appearance = computed(() => {
  if (preference.value !== 'system') {
    return preference.value;
  }
  return dark.value ? 'dark' : 'light';
});

function read() {
  try {
    const value = localStorage.getItem(key);
    preference.value = value === 'light' || value === 'dark' ? value : 'system';
    themeSaved.value = true;
  } catch {
    themeSaved.value = false;
  }
}

export function selectAppearance(value: Preference) {
  preference.value = value;
  try {
    localStorage.setItem(key, value);
    themeSaved.value = true;
  } catch {
    themeSaved.value = false;
  }
}

export function installAppearance() {
  const system = window.matchMedia?.('(prefers-color-scheme: dark)');
  dark.value = system?.matches ?? false;
  read();
  watch(
    appearance,
    (value) => {
      document.documentElement.dataset.diaryTheme = value;
    },
    { immediate: true, flush: 'sync' },
  );
  system?.addEventListener('change', (event) => {
    dark.value = event.matches;
  });
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) {
      read();
    }
  });
}
