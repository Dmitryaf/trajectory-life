import { courseHeadline, type CourseVersion } from '@/model/course';
import type { AppSettings, DailyEntry, LifeEventRecord, MonthlyReview, ResultRecord, WeeklyReview } from '@/types';
import { endOfWeek, formatDate, startOfWeek } from '@/services/dates';

export const journalTypes = [
  { id: 'course', label: 'Мои ориентиры' },
  { id: 'sleep', label: 'Заметки о сне' },
  { id: 'day', label: 'Записи дня' },
  { id: 'result', label: 'Итоги' },
  { id: 'event', label: 'События' },
  { id: 'thought', label: 'Мысли' },
  { id: 'week', label: 'Обзоры недели' },
  { id: 'month', label: 'Обзоры месяца' },
  { id: 'experiment', label: 'Завершённые эксперименты' },
] as const;

type ReviewField = [anchor: string, value: string];

type JournalItem = {
  key: string;
  type: (typeof journalTypes)[number]['id'];
  label: string;
  date: string;
  timestamp: string;
  title: string;
  text: string;
  to: string;
  reviewFields?: ReviewField[];
  coveredThrough?: string;
  areas?: string[];
};

export function journalRecordPath(path: '/results' | '/events', record: ResultRecord | LifeEventRecord) {
  return record.id === undefined ? `${path}?from=${record.date}&to=${record.date}` : `${path}?entry=${record.id}`;
}

export function journalItemDate(item: JournalItem) {
  if (item.type === 'month') {
    return formatDate(item.date, { month: 'long', year: 'numeric' });
  }
  if (!item.coveredThrough || item.coveredThrough === item.date) {
    return formatDate(item.date, { day: 'numeric', month: 'long', year: 'numeric' });
  }
  const end = formatDate(item.coveredThrough, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${formatDate(item.date, { day: 'numeric', month: 'short' })} — ${end}`;
}

export function journalPreview(item: JournalItem, query: string) {
  const search = query.trim().toLocaleLowerCase('ru-RU');
  const match = item.reviewFields?.find(([, value]) => value.toLocaleLowerCase('ru-RU').includes(search));
  return match ? { ...item, title: match[1], text: '', to: `${item.to}#${item.type}-${match[0]}` } : item;
}

function dayItem(entry: DailyEntry, includeOtherDays: boolean): JournalItem | undefined {
  const hasNote = Boolean(entry.importantFact.trim() || entry.lifeAreas.length);
  if (!hasNote && (!includeOtherDays || entry.sleepNote?.trim())) {
    return;
  }
  return {
    key: `day:${entry.date}`,
    type: 'day',
    label: hasNote ? 'Запись' : 'Показатели дня',
    date: entry.date,
    timestamp: entry.updatedAt,
    title: hasNote ? entry.importantFact : formatDate(entry.date, { weekday: 'long' }),
    areas: entry.lifeAreas,
    text: '',
    to: `/today?date=${entry.date}${hasNote ? '#day-note' : ''}`,
  };
}

function recordDescription(record: ResultRecord | LifeEventRecord) {
  if ('area' in record) {
    return record.kind === 'entry' ? ({ type: 'day', label: 'Запись' } as const) : ({ type: 'result', label: 'Итог' } as const);
  }
  return record.type === 'insight' ? ({ type: 'thought', label: 'Мысль' } as const) : ({ type: 'event', label: 'Событие' } as const);
}

export function journalFeed(
  data: {
    courses?: readonly CourseVersion[];
    dailyEntries: readonly DailyEntry[];
    results: readonly ResultRecord[];
    lifeEvents: readonly LifeEventRecord[];
    weeklyReviews: readonly WeeklyReview[];
    monthlyReviews: readonly MonthlyReview[];
    settings: Pick<AppSettings, 'experimentHistory'>;
  },
  includeOtherDays = false,
): JournalItem[] {
  const items: JournalItem[] = [];
  data.courses?.forEach((v, i, history) =>
    items.push({
      key: 'course:' + v.id,
      type: 'course',
      label: 'Мои ориентиры',
      date: v.date,
      timestamp: v.createdAt,
      title: courseHeadline(v, history[i - 1]),
      text: [v.reason, v.focus, v.protect, v.direction, v.character, v.goal, v.criterion, v.closedGoal?.title].filter(Boolean).join('\n'),
      to: '/course?version=' + encodeURIComponent(v.id) + '&date=' + v.date,
    }),
  );
  for (const entry of data.dailyEntries) {
    if (entry.sleepNote?.trim()) {
      items.push({
        key: `sleep:${entry.date}`,
        type: 'sleep',
        label: 'Заметка о сне',
        date: entry.date,
        timestamp: entry.updatedAt,
        title: entry.sleepNote,
        text: '',
        to: `/today?date=${entry.date}#sleep-note`,
      });
    }
    const day = dayItem(entry, includeOtherDays);
    if (day) {
      items.push(day);
    }
  }
  for (const [type, records, path] of [
    ['result', data.results, '/results'],
    ['event', data.lifeEvents, '/events'],
  ] as const) {
    for (const record of records) {
      items.push({
        key: `${type}:${record.id ?? record.createdAt}`,
        ...recordDescription(record),
        date: record.date,
        timestamp: record.createdAt,
        title: record.title || record.note,
        text: record.note,
        ...('area' in record ? { areas: [record.area] } : {}),
        to: journalRecordPath(path, record),
      });
    }
  }
  function addReview(type: 'week' | 'month', date: string, timestamp: string, fields: ReviewField[], coveredThrough?: string) {
    const reviewFields = fields.filter(([, value]) => value.trim());
    if (!reviewFields.length) {
      return;
    }
    items.push({
      key: `${type}:${date}`,
      type,
      date,
      coveredThrough,
      timestamp,
      label: type === 'week' ? 'Обзор недели' : 'Обзор месяца',
      title: '',
      text: reviewFields.map(([, value]) => value).join('\n'),
      to: `/${type}?${type}=${date}`,
      reviewFields,
    });
  }
  for (const review of data.weeklyReviews) {
    addReview(
      'week',
      review.weekStart,
      review.updatedAt,
      [
        ['impression', review.impression],
        ['decision', review.nextLever],
        ['plan', review.ifThenPlan],
        ['outcome', review.previousPlanOutcome],
        ['context', review.stateContext],
        ['support', review.support],
        ['obstacle', review.obstacle],
        ...review.results.map<ReviewField>((value, index) => [`result-${index}`, value]),
        ...review.highlights.map<ReviewField>((value, index) => [`highlight-${index}`, value]),
      ],
      review.coveredThrough || endOfWeek(review.weekStart),
    );
  }
  for (const review of data.monthlyReviews) {
    addReview('month', review.monthStart, review.updatedAt, [
      ['impression', review.impression],
      ['focus', review.nextFocus],
      ['mainPattern', review.mainPattern],
      ['support', review.support],
      ['obstacle', review.obstacle],
      ['courseChange', review.courseChange],
      ['plan', review.ifThenPlan],
    ]);
  }
  for (const experiment of data.settings.experimentHistory) {
    items.push({
      key: `experiment:${experiment.id}`,
      type: 'experiment',
      date: experiment.endDate,
      timestamp: experiment.completedAt,
      label: 'Завершённый эксперимент',
      title: experiment.title,
      text: experiment.conclusion,
      to: `/week?week=${startOfWeek(experiment.endDate)}#experiment-${encodeURIComponent(experiment.id)}`,
    });
  }
  return items.sort(
    (left, right) =>
      right.date.localeCompare(left.date) || right.timestamp.localeCompare(left.timestamp) || left.key.localeCompare(right.key),
  );
}
