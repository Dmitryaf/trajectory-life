import { expect, it } from 'vitest';
import { emptyDailyEntry, unassignedResultArea } from '@/types';
import { topicCount, topicDays } from '../topicDays';

it('counts distinct tagged days and leaves gaps for months without tags', () => {
  const date = '2026-05-03';
  const record = { date, title: 'Пробежка', note: '', createdAt: date, area: 'health' };
  const days = topicDays(
    [{ ...emptyDailyEntry(date), lifeAreas: ['health'] }],
    [record, record, { ...record, date: '2026-05-08', area: 'career' }, { ...record, date: '2026-06-02', area: unassignedResultArea }],
  );
  expect(topicCount(days, '2026-05', 'health')).toEqual({ value: 1, total: 2 });
  expect(topicCount(days, '2026-05', 'family')).toEqual({ value: 0, total: 2 });
  expect(topicCount(days, '2026-06', 'health')).toEqual({ value: null, total: 0 });
});
