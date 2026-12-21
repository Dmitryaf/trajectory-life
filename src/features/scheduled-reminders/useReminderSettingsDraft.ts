import { computed, ref, watch, type Ref } from 'vue';
import { plainCopy } from '@/services/plain';
import type { ReminderPreferences } from './preferences';

// Lives with the application shell so a trip to the principle editor keeps the form in this tab.
export function useReminderSettingsDraft(
  preferences: Ref<ReminderPreferences>,
  persist: (next: ReminderPreferences, background: boolean) => Promise<void>,
) {
  const draft = ref(plainCopy(preferences.value));
  const background = ref(Boolean(preferences.value.deviceId));
  const busy = ref(false);
  const error = ref('');
  const status = ref('');
  const conflict = ref(false);
  const dirty = computed(
    () => background.value !== Boolean(preferences.value.deviceId) || JSON.stringify(draft.value) !== JSON.stringify(preferences.value),
  );
  let revision = 0;

  function reset() {
    revision += 1;
    draft.value = plainCopy(preferences.value);
    background.value = Boolean(preferences.value.deviceId);
    conflict.value = false;
    busy.value = false;
    status.value = '';
    error.value = '';
  }

  watch(
    [draft, background],
    () => {
      status.value = '';
      error.value = '';
    },
    { deep: true, flush: 'sync' },
  );

  function beforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault();
    event.returnValue = '';
  }
  watch(dirty, (value, _, onCleanup) => {
    if (value) {
      window.addEventListener('beforeunload', beforeUnload);
      onCleanup(() => window.removeEventListener('beforeunload', beforeUnload));
    }
  });

  async function save() {
    if (!dirty.value || busy.value || conflict.value) {
      return;
    }
    const currentRevision = revision;
    busy.value = true;
    error.value = '';
    try {
      await persist(plainCopy(draft.value), background.value);
      if (currentRevision === revision) {
        reset();
        status.value = 'Настройки сохранены.';
      }
    } catch (reason) {
      if (currentRevision === revision) {
        error.value = reason instanceof Error ? reason.message : 'Не удалось сохранить настройки.';
      }
    } finally {
      if (currentRevision === revision) {
        busy.value = false;
      }
    }
  }

  return { draft, background, dirty, busy, error, status, conflict, reset, save };
}
