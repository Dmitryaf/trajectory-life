import { describe, expect, it } from 'vitest';
import type { SelfReminder } from '@/model/selfReminder';
import { activeReminders, groupPrinciples } from '../collection';
import { parseReminderCollection } from '../import';

const row: SelfReminder = {
  id: 'legacy',
  category: 'principle',
  title: 'Прогулка',
  text: 'Текст\n\nЕщё абзац',
  createdAt: '2026-10-12T10:00:00.000Z',
};
const file = (items: unknown[]) => JSON.stringify({ format: 'trajectory-self-reminders', version: 1, items });

describe('reminder collection', () => {
  it('sorts active principles globally or by group, with explicit order before legacy rows', () => {
    const records: SelfReminder[] = [
      row,
      { ...row, id: 'foundation', principleGroup: 'foundation', order: 0 },
      { ...row, id: 'pin-practice', principleGroup: 'practice', pinned: true },
      { ...row, id: 'practice', principleGroup: 'practice', order: 1 },
      { ...row, id: 'pin-foresight', principleGroup: 'foresight', pinned: true, order: 2 },
      { ...row, id: 'archive', archived: true },
      { ...row, id: 'legacy-a' },
    ];
    const active = activeReminders(records, 'principle');
    expect(active.map(({ id }) => id)).toEqual(['pin-foresight', 'pin-practice', 'foundation', 'practice', 'legacy', 'legacy-a']);
    expect(groupPrinciples(active).map(({ reminders }) => reminders.map(({ id }) => id))).toEqual([
      ['foundation'],
      ['pin-practice', 'practice'],
      ['pin-foresight'],
      ['legacy', 'legacy-a'],
    ]);
  });

  it('validates every row before returning a collection and keeps identifiers and line breaks', () => {
    expect(parseReminderCollection(file([row, { ...row, id: 'different' }]))).toEqual([row, { ...row, id: 'different' }]);
    expect(() => parseReminderCollection(file([row, { ...row, id: ' legacy ' }]))).toThrow('Запись 2');
    expect(() => parseReminderCollection(file([row, { ...row, order: -1 }]))).toThrow('Запись 2');
    expect(() => parseReminderCollection(file([{ ...row, category: 'question', pinned: false }]))).toThrow('Запись 1');
    expect(() => parseReminderCollection('{"format":"trajectory-self-reminders","version":2,"items":[]}')).toThrow('Версия');
    expect(() => parseReminderCollection('{"version":1,"items":[]}')).toThrow('формат');
  });
});
