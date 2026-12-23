import { describe, expect, it } from 'vitest';
import type { SelfReminder } from '@/model/selfReminder';
import { activeReminders } from '../collection';
import { parseReminderCollection, reminderCollection } from '../import';

const row: SelfReminder = {
  id: 'legacy',
  category: 'principle',
  title: 'Прогулка',
  text: 'Текст\n\nЕщё абзац',
  createdAt: '2026-10-12T10:00:00.000Z',
};
const file = (items: unknown[]) => JSON.stringify({ format: 'trajectory-self-reminders', version: 1, items });

describe('reminder collection', () => {
  it('sorts active principles across legacy groups, with explicit order before legacy rows', () => {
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
  });

  it('round-trips reminder groups, order and archive without exporting private answers', () => {
    const principle = { ...row, section: 'Отношения', principleGroup: 'practice' as const, order: 2, pinned: true };
    const question = { ...row, id: 'q', category: 'question' as const, archived: true };
    const lesson = { ...row, id: 'old', category: 'lesson' as const };
    const records = [principle, { ...question, answer: 'private' }, lesson];
    for (const category of ['all', 'principle', 'question'] as const) {
      const file = JSON.stringify(reminderCollection(records, category));
      expect(file).not.toContain('private');
      expect(parseReminderCollection(file)).toEqual(
        category === 'all' ? [principle, question, lesson] : [category === 'question' ? question : principle],
      );
    }
  });

  it('validates every row before returning a collection and keeps identifiers and line breaks', () => {
    expect(parseReminderCollection(file([row, { ...row, id: 'different' }]))).toEqual([row, { ...row, id: 'different' }]);
    expect(() => parseReminderCollection(file([row, { ...row, id: ' legacy ' }]))).toThrow('Запись 2');
    expect(() => parseReminderCollection(file([row, { ...row, order: -1 }]))).toThrow('Запись 2');
    expect(() => parseReminderCollection(file([{ ...row, section: 'x'.repeat(81) }]))).toThrow('Запись 1');
    expect(() => parseReminderCollection(file([{ ...row, category: 'question', section: 'Семья' }]))).toThrow('Запись 1');
    expect(() => parseReminderCollection(file([{ ...row, category: 'question', pinned: false }]))).toThrow('Запись 1');
    expect(() => parseReminderCollection('{"format":"trajectory-self-reminders","version":2,"items":[]}')).toThrow('Версия');
    expect(() => parseReminderCollection('{"version":1,"items":[]}')).toThrow('формат');
  });
});
