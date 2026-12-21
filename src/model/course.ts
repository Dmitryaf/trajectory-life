import type { AppSettings } from './schema';

export type CourseText = {
  direction: string;
  character: string;
  focus: string;
  protect: string;
  goal: string;
  criterion: string;
  reviewDate: string;
};
export type CourseVersion = CourseText & {
  id: string;
  date: string;
  createdAt: string;
  updatedAt: string;
  reason: string;
  goalId: string;
  closedGoal: { id: string; title: string; outcome: 'achieved' | 'stopped' | 'replaced' } | null;
};

export const courseQuestions = [
  ['direction', 'Как я хочу жить?'],
  ['character', 'Каким человеком я хочу быть?'],
  ['focus', 'Что сейчас требует моего внимания?'],
  ['protect', 'Что мне важно сохранить, пока я этим занимаюсь?'],
] as const;

export function initialCourse(settings: Pick<AppSettings, 'activeFocusTitle' | 'focusOutcomeCriterion' | 'focusReviewDate'>): CourseText {
  return {
    direction: '',
    character: '',
    focus: '',
    protect: '',
    goal: settings.activeFocusTitle,
    criterion: settings.focusOutcomeCriterion,
    reviewDate: settings.focusReviewDate,
  };
}

export function compareCourse(a: CourseVersion, b: CourseVersion) {
  return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}
export function courseAt(versions: readonly CourseVersion[], date: string) {
  return versions.reduce<CourseVersion | undefined>(
    (latest, item) => (item.date <= date && (!latest || compareCourse(item, latest) > 0) ? item : latest),
    undefined,
  );
}
export function courseInPeriod(versions: readonly CourseVersion[], start: string, end: string) {
  if (start > end) {
    return [];
  }
  const sorted = versions.filter((v) => v.date <= end).sort(compareCourse);
  const first = sorted.findIndex((v) => v.date >= start);
  if (first < 0) {
    return sorted.slice(-1);
  }
  return sorted.slice(sorted[first]?.date === start ? first : Math.max(0, first - 1));
}

export function courseHeadline(item: CourseVersion, previous?: CourseVersion) {
  if (item.closedGoal?.outcome === 'achieved') {
    return 'Цель достигнута';
  }
  if (item.closedGoal?.outcome === 'stopped') {
    return 'Отказ от цели';
  }
  if (item.closedGoal?.outcome === 'replaced') {
    return 'Новая цель';
  }
  if (!previous) {
    return 'Мои ориентиры';
  }
  if (previous.direction !== item.direction || previous.character !== item.character) {
    return 'Пересмотр направления';
  }
  if (previous.focus !== item.focus || previous.protect !== item.protect) {
    return 'Смена фокуса';
  }
  return 'Изменение цели';
}
export function courseDescription(item: CourseVersion, previous?: CourseVersion) {
  const values = courseQuestions.flatMap(([k]) => (item[k] !== previous?.[k] ? [item[k]] : []));
  if (item.closedGoal) {
    values.push(item.closedGoal.title);
  }
  if (item.goal !== previous?.goal || item.criterion !== previous?.criterion) {
    values.push(item.goal, item.criterion);
  }
  return [item.reason, ...values].filter(Boolean).join(' · ') || 'Посмотреть запись';
}

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function normalizeCourse(value: unknown): CourseVersion {
  const v = value as CourseVersion;
  if (
    !v ||
    typeof v !== 'object' ||
    ![
      'id',
      'date',
      'createdAt',
      'updatedAt',
      'direction',
      'character',
      'focus',
      'protect',
      'goal',
      'criterion',
      'reviewDate',
      'reason',
      'goalId',
    ].every((k) => typeof v[k as keyof CourseVersion] === 'string') ||
    !v.id.trim() ||
    !validDate(v.date) ||
    !Number.isFinite(Date.parse(v.createdAt)) ||
    !Number.isFinite(Date.parse(v.updatedAt)) ||
    Boolean(v.goal.trim()) !== Boolean(v.goalId.trim()) ||
    (v.reviewDate && !validDate(v.reviewDate)) ||
    (v.closedGoal !== null &&
      (!v.closedGoal ||
        typeof v.closedGoal.id !== 'string' ||
        !v.closedGoal.id ||
        typeof v.closedGoal.title !== 'string' ||
        !v.closedGoal.title.trim() ||
        !['achieved', 'stopped', 'replaced'].includes(v.closedGoal.outcome)))
  ) {
    throw new Error('Некорректная версия ориентиров');
  }
  const { id, date, createdAt, updatedAt, direction, character, focus, protect, goal, criterion, reviewDate, reason, goalId, closedGoal } =
    v;
  return {
    id,
    date,
    createdAt,
    updatedAt,
    direction,
    character,
    focus,
    protect,
    goal,
    criterion,
    reviewDate,
    reason,
    goalId,
    closedGoal: closedGoal && { id: closedGoal.id, title: closedGoal.title, outcome: closedGoal.outcome },
  };
}
