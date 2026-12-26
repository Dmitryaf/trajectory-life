import { h } from 'vue';
import { notifySaved } from '@/services/notifications';
import JournalMark from '@/shared/ui/overlays/JournalMark.vue';

const added = {
  entry: 'Запись сохранена',
  thought: 'Мысль добавлена',
  event: 'Событие добавлено',
  result: 'Итог добавлен',
};

export function notifyJournalAdded(kind: keyof typeof added, date: string, id?: number) {
  const mark = kind === 'entry' ? 'result' : kind;
  const section = mark === 'thought' ? 'event' : mark;
  const target = id === undefined ? undefined : `journal-${section}-${id}`;
  notifySaved(added[kind], () => h(JournalMark, { kind: mark, target, date }));
}

export function notifyReminderAdded(id: string, question: boolean) {
  const target = `reminder-entry-${id}`;
  notifySaved(question ? 'Вопрос добавлен' : 'Принцип добавлен', () => h(JournalMark, { kind: 'reminder', target }));
}
