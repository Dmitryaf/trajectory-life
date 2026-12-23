import { normalizeSelfReminder, type SelfReminder } from '@/model/selfReminder';

const format = 'trajectory-self-reminders';
const version = 1;

export type ReminderSelection = 'all' | 'question' | 'principle';

export function reminderCollection(reminders: readonly SelfReminder[], selection: ReminderSelection) {
  const items = reminders.filter((row) => selection === 'all' || row.category === selection).map(normalizeSelfReminder);
  return { format, version, items };
}

export function parseReminderCollection(text: string): SelfReminder[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('Файл содержит некорректный JSON.');
  }
  if (!value || typeof value !== 'object' || !('format' in value) || value.format !== format) {
    throw new Error('Выберите файл формата «Напоминания себе».');
  }
  if (!('version' in value) || value.version !== version) {
    throw new Error('Версия файла напоминаний не поддерживается.');
  }
  if (!('items' in value) || !Array.isArray(value.items)) {
    throw new Error('В файле отсутствует список напоминаний.');
  }

  const seen = new Set<string>();
  return value.items.map((item: unknown, index) => {
    const number = index + 1;
    let reminder: SelfReminder;
    try {
      reminder = normalizeSelfReminder(item);
    } catch {
      throw new Error(`Запись ${number} содержит неверные данные.`);
    }
    if (
      reminder.category !== 'principle' &&
      ('section' in (item as object) || 'principleGroup' in (item as object) || 'pinned' in (item as object))
    ) {
      throw new Error(`Запись ${number} содержит свойства принципа в другой категории.`);
    }
    if (seen.has(reminder.id)) {
      throw new Error(`Запись ${number} повторяет идентификатор другой записи.`);
    }
    seen.add(reminder.id);
    return reminder;
  });
}
