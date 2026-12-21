import { computed, inject, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch, type InjectionKey, type Ref } from 'vue';
import type { useAppStore } from '@/stores/app';
import { readBackupPlan, saveBackupPlan, removeBackupPlan, withBackupLock, type BackupPlan } from '@/services/backupPlan';
import { recordDeviceUse, dismissBackupOffer } from '@/services/deviceDiary';
import { loadCloudSnapshot } from '@/services/cloudSync';
import { linkMatchesSession } from '@/services/cloudProtection';
import { notifyInfo } from '@/services/notifications';
import { afterDays, copyDiary, nextBackup } from './regular';

type Store = ReturnType<typeof useAppStore>;
type Update = (plan: BackupPlan) => BackupPlan;
const key: InjectionKey<ReturnType<typeof provideRegularBackups>> = Symbol('regularBackups');

export function provideRegularBackups(store: Store, owner: Readonly<Ref<string>>, ready: Readonly<Ref<boolean>>) {
  const plan = shallowRef<BackupPlan>();
  const error = ref('');
  const busy = ref(false);
  const loaded = ref(false);
  const now = ref(Date.now());
  const online = ref(navigator.onLine !== false);
  const waitingForNetwork = computed(() => {
    const p = plan.value;
    return !!p?.linked && !!p.directory && !p.failure && !online.value && nextBackup(p) <= now.value;
  });
  const identity = computed(() => (ready.value ? owner.value : ''));
  const due = computed(() => {
    const p = plan.value;
    if (!p || (p.later && now.value < p.later)) {
      return '';
    }
    if (p.failure) {
      return 'failure';
    }
    if (!p.directory && !p.manualOnly && nextBackup(p) <= now.value) {
      return 'download';
    }
    if (p.remindCode && afterDays(p.codeCheckedAt, 90) <= now.value) {
      return 'code';
    }
    return '';
  });
  let generation = 0;
  let timer: number | undefined;
  function schedule() {
    window.clearTimeout(timer);
    const p = plan.value;
    if (!p || document.hidden) {
      return;
    }
    const deadlines = [nextBackup(p), p.later ?? 0, p.remindCode ? afterDays(p.codeCheckedAt, 90) : 0].filter((value) => value > now.value);
    if (deadlines.length) {
      timer = window.setTimeout(refresh, Math.min(2_000_000_000, Math.min(...deadlines) - now.value + 10));
    }
  }

  async function perform(task: (user: string, guard: () => void) => Promise<BackupPlan | undefined>) {
    const user = identity.value;
    if (!user || busy.value) {
      return;
    }
    const sequence = generation;
    const scope = store.createCloudOperationScope();
    function guard() {
      scope.assertCurrent();
      if (sequence !== generation || user !== identity.value) {
        throw new Error('Профиль изменился');
      }
    }
    busy.value = true;
    error.value = '';
    try {
      const current = await task(user, guard);
      guard();
      plan.value = current;
      loaded.value = true;
    } catch {
      if (sequence === generation && user === identity.value) {
        error.value = 'Не удалось проверить настройки копий. Повторите попытку.';
      }
    } finally {
      if (sequence === generation) {
        busy.value = false;
        now.value = Date.now();
        schedule();
      }
    }
  }

  async function write(p: BackupPlan, force: boolean, guard: () => void) {
    const check = () => {
      guard();
      if (p.linked && !linkMatchesSession(p.owner, p.series.writer.salt)) {
        throw new Error('Обновите защиту копий');
      }
      if (document.hidden || !store.loaded || store.cloudSyncStatus === 'conflict') {
        throw new Error('Дневник пока недоступен');
      }
    };
    check();
    if (p.linked) {
      // A stale device must check the current cloud key before writing a linked file.
      if (!navigator.onLine || !(await loadCloudSnapshot(store.createCloudOperationScope()))) {
        throw new Error('Для связанных копий нужна сверка с облаком.');
      }
      check();
    }
    const updated = await copyDiary(p, store.exportData(), force, check);
    check();
    await saveBackupPlan(updated, p.id);
    guard();
    if (!updated.directory) {
      notifyInfo('Скачивание защищённой копии начато');
    } else if (updated.verifiedAt !== p.verifiedAt) {
      notifyInfo('Резервная копия сохранена и проверена');
    }
    return updated;
  }

  function refresh() {
    if (document.hidden) {
      window.clearTimeout(timer);
      return;
    }
    void perform((user, guard) =>
      withBackupLock(user, async () => {
        const p = await readBackupPlan(user);
        guard();
        if (
          !p?.directory ||
          p.failure ||
          nextBackup(p) > Date.now() ||
          store.cloudSyncStatus === 'conflict' ||
          (p.linked && !navigator.onLine)
        ) {
          return p;
        }
        return write(p, false, guard);
      }),
    );
  }

  function enable(newPlan: BackupPlan) {
    return perform((user, guard) =>
      withBackupLock(user, async () => {
        guard();
        if (newPlan.owner !== user) {
          throw new Error('Профиль изменился');
        }
        await saveBackupPlan(newPlan);
        const stored = await readBackupPlan(user);
        guard();
        if (!stored || stored.id !== newPlan.id) {
          throw new Error('Проверьте настройки');
        }
        plan.value = stored;
        dismissBackupOffer();
        return write(stored, true, guard);
      }),
    );
  }

  function update(modify: Update, copy = false) {
    const id = plan.value?.id;
    return perform((user, guard) =>
      withBackupLock(user, async () => {
        const stored = await readBackupPlan(user);
        guard();
        if (!stored || stored.id !== id) {
          plan.value = stored;
          throw new Error('Обновите настройки.');
        }
        const updated = modify(stored);
        if (copy || (updated.directory && !updated.failure && nextBackup(updated) <= Date.now())) {
          return write(updated, copy, guard);
        }
        await saveBackupPlan(updated, id);
        return updated;
      }),
    );
  }
  function disable() {
    const id = plan.value?.id;
    if (!id) {
      return Promise.resolve();
    }
    return perform(async (user, guard) => {
      guard();
      await removeBackupPlan(user, id);
      return undefined;
    });
  }
  function create() {
    return update((p) => p, true);
  }
  function later() {
    return update((p) => ({ ...p, later: afterDays(Date.now(), 1) }));
  }

  watch(
    identity,
    () => {
      generation++;
      window.clearTimeout(timer);
      busy.value = loaded.value = false;
      plan.value = undefined;
      error.value = '';
      refresh();
    },
    { immediate: true, flush: 'sync' },
  );
  store.$onAction(({ name, after }) => {
    if (/^(save|add|update|remove|delete|import)/.test(name) && !name.includes('Draft')) {
      after(() => {
        if (store.dailyEntries.length || store.results.length || store.lifeEvents.length) {
          recordDeviceUse();
        }
        if (plan.value?.directory && !plan.value.failure && nextBackup(plan.value) <= Date.now()) {
          refresh();
        }
      });
    }
  });
  function updateConnection() {
    online.value = navigator.onLine !== false;
    now.value = Date.now();
    const p = plan.value;
    if (online.value && p?.linked && p.directory && !p.failure && nextBackup(p) <= now.value) {
      refresh();
    }
  }
  onMounted(() => {
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
  });
  onBeforeUnmount(() => {
    generation++;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('online', updateConnection);
    window.removeEventListener('offline', updateConnection);
  });
  const result = { plan, error, busy, loaded, waitingForNetwork, identity, due, enable, update, disable, create, later, refresh };
  provide(key, result);
  return result;
}

export function useRegularBackups() {
  return inject(key, null);
}
