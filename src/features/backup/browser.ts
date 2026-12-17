import { downloadJson } from '@/features/export/browser';
import { normalizeSnapshot } from './snapshot';

export function confirmBackupImport(payload: unknown, fileName: string, hasCloudSession: boolean): boolean {
  const data = normalizeSnapshot(payload);
  const dates = [...data.dailyEntries, ...data.results, ...(data.lifeEvents ?? [])]
    .map((r) => r.date)
    .concat(
      data.weeklyReviews.map((w) => w.weekStart),
      (data.monthlyReviews ?? []).map((m) => m.monthStart),
    )
    .sort();
  const span = dates.length ? '\nДаты записей и начала обзоров — ' + dates[0] + ' … ' + dates.at(-1) : '';
  const preview = `Дней — ${data.dailyEntries.length}, итогов — ${data.results.length}, событий и мыслей — ${(data.lifeEvents ?? []).length}, обзоров — ${data.weeklyReviews.length + (data.monthlyReviews ?? []).length}.${span}`;
  const cloudWarning = hasCloudSession
    ? '\nВосстановленные данные также будут отправлены в аккаунт для замены облачной копии. При ошибке обновление может потребовать повторного действия.'
    : '';
  return window.confirm(
    `Заменить текущие записи и настройки данными из файла «${fileName}»?\n${preview}\nТекущие записи, обзоры, журнал и черновики будут заменены, а не объединены с копией.${cloudWarning}\nДля проверки файла без замены нажмите «Отмена».`,
  );
}

export function downloadBackup(payload: unknown): void {
  downloadJson(payload, `trajectory-backup-${new Date().toISOString().slice(0, 10)}.json`);
}
