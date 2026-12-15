import { h } from 'vue';
import { notifySaved } from '@/services/notifications';
import JournalMark from '@/shared/ui/overlays/JournalMark.vue';

const added = {
  thought: 'Мысль добавлена',
  event: 'Событие добавлено',
  result: 'Итог добавлен',
};

export function notifyJournalAdded(kind: keyof typeof added, date: string, id?: number) {
  const section = kind === 'thought' ? 'event' : kind;
  const target = id === undefined ? undefined : `journal-${section}-${id}`;
  notifySaved(added[kind], () => h(JournalMark, { kind, target, date }));
}

export function notifyReminderAdded(id: string) {
  const target = `reminder-entry-${id}`;
  notifySaved('Запись сохранена', () => h(JournalMark, { kind: 'reminder', target }));
}
