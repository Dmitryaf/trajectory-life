import { recordsForReview } from '../reviewPeriods';
import { it, expect } from 'vitest';
import { initialCourse, courseHeadline } from '@/model/course';
import { defaultSettings } from '@/types';
import { reviseCourse } from '../useCourseEditor';
const original = initialCourse({ ...defaultSettings, activeFocusTitle: 'Сдать экзамен' });
const input = { ...original, reason: '', change: 'keep' as const };
it('can keep a specific goal while changing focus without imposing an identity', () => {
  const v = reviseCourse({ ...input, focus: 'Отдых' }, null, original, false, '2026-03-01');
  expect(v.goal).toBe(original.goal);
  expect(v.direction).toBe('');
  const next = reviseCourse({ ...input, focus: 'Друзья' }, v, v, false, '2026-03-05');
  expect(next.goalId).toBe(v.goalId);
  expect(courseHeadline(next, v)).toBe('Смена фокуса');
  const fixed = reviseCourse({ ...input, focus: 'Мои друзья' }, next, next, true, '2026-03-12');
  expect(fixed.id).toBe(next.id);
  expect(fixed.date).toBe(next.date);
});
it('retires a due invitation on a new revision without forgetting a future date or changing history', () => {
  const first = reviseCourse({ ...input, reviewDate: '2026-03-16' }, null, original, false, '2026-03-01');
  const next = { ...input, reviewDate: first.reviewDate, focus: 'Прогулки' };
  expect(reviseCourse(next, first, first, false, '2026-03-05').reviewDate).toBe(first.reviewDate);
  expect(reviseCourse(next, first, first, true, '2026-03-18').reviewDate).toBe(first.reviewDate);
  expect(reviseCourse(next, first, first, false, '2026-03-18').reviewDate).toBe('');
});

it('records a deliberate ending and refuses empty revisions', () => {
  expect(() => reviseCourse(input, null, original, false, '2026-03-01')).toThrow();
  for (const change of ['achieved', 'stopped', 'replaced'] as const) {
    const v = reviseCourse({ ...input, change, goal: 'Новая цель' }, null, original, false, '2026-03-02');
    expect(v.closedGoal?.title).toBe(original.goal);
    expect(v.goal).toBe(change === 'replaced' ? 'Новая цель' : '');
  }
});

it('shares a day between revisions and limits the preview to the actual review dates', () => {
  const base = reviseCourse({ ...input, focus: 'Сдать пробный тест' }, null, original, false, '2026-03-01');
  const change = { ...base, focus: 'Взять отпуск', id: 'a', date: '2026-03-12', createdAt: '2026-03-12T12:00:00Z' };
  const later = { ...change, focus: 'Выспаться перед экзаменом', id: 'b', createdAt: '2026-03-12T21:00:00Z' };
  const result = (date: string) => ({ date, title: date, note: '', area: 'sport' as const, createdAt: date + 'T12:00:00Z' });
  const groups = recordsForReview(
    [later, base, change],
    '2026-03-09',
    '2026-03-15',
    ['2026-03-16', '2026-03-12', '2026-03-08', '2026-03-10', '2026-03-11'].map(result),
    [],
  );
  expect(groups).toEqual([
    { from: '2026-03-09', to: '2026-03-11', versions: [base], preview: [{ date: '2026-03-11', label: 'Итог', text: '2026-03-11' }] },
    {
      from: '2026-03-12',
      to: '2026-03-15',
      versions: [change, later],
      preview: [{ date: '2026-03-12', label: 'Итог', text: '2026-03-12' }],
    },
  ]);
  expect(recordsForReview([change], '2026-03-01', '2026-03-10', [], [])).toEqual([]);
});
