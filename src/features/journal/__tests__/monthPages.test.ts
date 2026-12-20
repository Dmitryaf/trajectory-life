import { describe, it, expect } from 'vitest';
import { emptyDailyEntry, emptyMonthlyReview, emptyWeeklyReview } from '@/types';
import { monthPage } from '../monthPages';

const version = (date: string, focus: string) => ({
  id: date,
  date,
  createdAt: date + 'T12:00:00Z',
  updatedAt: date + 'T12:00:00Z',
  direction: '',
  character: '',
  focus,
  protect: '',
  goal: '',
  criterion: '',
  reviewDate: '',
  reason: '',
  goalId: '',
  closedGoal: null,
});
const diary = {
  settings: { experimentHistory: [] },
  selfReminders: [],
  lifeEvents: [],
  results: [],
  dailyEntries: [{ ...emptyDailyEntry('2026-07-14'), importantFact: 'Закончил отчёт' }],
  weeklyReviews: [{ ...emptyWeeklyReview('2026-07-13'), impression: 'Всю неделю работал из дома' }],
  monthlyReviews: [{ ...emptyMonthlyReview('2026-07-01'), impression: 'Много работы' }],
  courses: [
    version('2026-05-01', 'Закончить ремонт'),
    version('2026-07-05', 'Доделать кухню'),
    version('2026-07-19', 'Провести отпуск с семьёй'),
    version('2026-09-10', 'Пойти на курсы'),
  ],
};
describe('reading a month', () => {
  it('keeps the previous direction and every change, with review and note links', () => {
    const page = monthPage(diary, '2026-07-01');
    expect(page.courses.map((row) => row.date)).toEqual(['1–4 июля', '5–18 июля', '19–31 июля']);
    expect(page.courses.map((row) => row.text)).toEqual(['Закончить ремонт', 'Доделать кухню', 'Провести отпуск с семьёй']);
    expect(page.records.map((row) => row.text)).toEqual(['Много работы', 'Всю неделю работал из дома', 'Закончил отчёт']);
    expect(page.records.map((row) => row.to)).toEqual([
      '/month?month=2026-07-01#month-impression',
      '/week?week=2026-07-13#week-impression',
      '/today?date=2026-07-14#day-note',
    ]);
    expect(page.courses[1]).toMatchObject({ from: '2026-07-05', through: '2026-07-18' });
    expect(page.courses[1]?.to).toBe('/course?version=2026-07-05&date=2026-07-05');
  });
  it('leaves August blank despite an earlier direction and later changes', () => {
    const page = monthPage(diary, '2026-08-01');
    expect(page.empty).toBe(true);
    expect(page.records).toEqual([]);
    expect(page.courses.map((row) => row.text)).toEqual(['Провести отпуск с семьёй']);
  });
});

it('does not republish a reason from before the month in the carried focus', () => {
  const past = { ...version('2026-06-26', 'Сон'), reason: 'Разговор в июне' };
  expect(monthPage({ ...diary, courses: [past] }, '2026-07-01').courses[0].text).toBe('Сон');
});
