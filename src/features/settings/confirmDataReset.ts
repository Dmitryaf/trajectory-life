import { clearProtectionOffer } from '@/features/backup/protectionOffer';
import { clearDailyLayout } from '@/features/daily-entry/dailyLayout';
import { clearDeviceReminders } from '@/features/scheduled-reminders/push';
import type { useAppStore } from '@/stores/app';
import type { Session } from '@supabase/supabase-js';

export function confirmDataReset(hasCloudSession: boolean): boolean {
  const cloudWarning = hasCloudSession ? ' Приложение также отправит пустую копию в аккаунт. Проверьте её обновление в настройках.' : '';
  return (
    window.confirm(
      `Удалить записи, журнал, обзоры и настройки на этом устройстве?${cloudWarning} Скачанные файлы не удалятся. Перед этим можно скачать резервную копию.`,
    ) && window.confirm('Это действие нельзя отменить. Точно удалить эти данные?')
  );
}

export async function resetJournal(store: ReturnType<typeof useAppStore>, session: Session | null) {
  await store.clearAll({ syncCloud: Boolean(session) });
  clearDailyLayout(session?.user.id ?? 'local');
  clearProtectionOffer(session?.user.id ?? 'local');
  await clearDeviceReminders(session?.user.id ?? 'local');
}
