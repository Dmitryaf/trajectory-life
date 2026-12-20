import { ref, watch } from 'vue';
import { dailyBlockOptions, type DailyBlockId } from '@/types';
import { notifyError } from '@/services/notifications';

const prefix = 'trajectory:daily-layout:';
const defaults = dailyBlockOptions.map((block) => block.id);

function readLayout(owner: string): DailyBlockId[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(prefix + owner) ?? 'null');
    if (Array.isArray(saved)) {
      return dailyBlockOptions.map((block) => block.id).filter((id) => saved.includes(id));
    }
  } catch {
    // Layout preferences are optional when browser storage is unavailable.
  }
  return defaults;
}

export function clearDailyLayout(owner: string) {
  try {
    localStorage.removeItem(prefix + owner);
  } catch {
    // Unavailable storage already falls back to the default layout.
  }
}

export function useDailyLayout(owner: () => string) {
  const primary = ref<DailyBlockId[]>([]);
  watch(
    owner,
    (id) => {
      primary.value = readLayout(id);
    },
    { immediate: true, flush: 'sync' },
  );

  function toggle(id: DailyBlockId) {
    const next = primary.value.includes(id) ? primary.value.filter((value) => value !== id) : [...primary.value, id];
    try {
      localStorage.setItem(prefix + owner(), JSON.stringify(next));
      primary.value = next;
    } catch {
      primary.value = readLayout(owner());
      notifyError('Не удалось сохранить расположение разделов на устройстве.');
    }
  }
  return { primary, toggle };
}
