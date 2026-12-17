import { courseHeadline, type CourseVersion } from '@/model/course';
import type { AppSettings, DailyEntry, LifeEventRecord, MonthlyReview, ResultRecord, WeeklyReview } from '@/types';
import { selfReminderCategories, type SelfReminder } from '@/model/selfReminder';
import { endOfWeek, formatDate, startOfWeek, toDateKey } from '@/services/dates';

export const journalTypes = [
  { id: 'course', label: 'Мои ориентиры' },
  { id: 'sleep', label: 'Заметки о сне' },
  { id: 'day', label: 'Заметки дня' },
  { id: 'result', label: 'Итоги' },
  { id: 'event', label: 'События и мысли' },
  { id: 'reminder', label: 'Принципы и мысли для себя' },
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
  archived?: boolean;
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

export function journalFeed(data: {
  courses?: readonly CourseVersion[];
  dailyEntries: readonly DailyEntry[];
  results: readonly ResultRecord[];
  lifeEvents: readonly LifeEventRecord[];
  selfReminders: readonly SelfReminder[];
  weeklyReviews: readonly WeeklyReview[];
  monthlyReviews: readonly MonthlyReview[];
  settings: Pick<AppSettings, 'experimentHistory'>;
}): JournalItem[] {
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
    if (entry.importantFact.trim() || entry.lifeAreas.length) {
      items.push({
        key: `day:${entry.date}`,
        type: 'day',
        label: 'Заметка дня',
        date: entry.date,
        timestamp: entry.updatedAt,
        title: entry.importantFact,
        areas: entry.lifeAreas,
        text: '',
        to: `/today?date=${entry.date}#day-note`,
      });
    }
  }
  for (const [type, records, path, label] of [
    ['result', data.results, '/results', 'Итог'],
    ['event', data.lifeEvents, '/events', 'Событие'],
  ] as const) {
    for (const record of records) {
      items.push({
        key: `${type}:${record.id ?? record.createdAt}`,
        type,
        label: 'type' in record && record.type === 'insight' ? 'Мысль' : label,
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
  for (const reminder of data.selfReminders) {
    items.push({
      key: `reminder:${reminder.id}`,
      type: 'reminder',
      label: selfReminderCategories.find((category) => category.value === reminder.category)!.label,
      date: toDateKey(new Date(reminder.createdAt)),
      timestamp: reminder.createdAt,
      title: reminder.title || reminder.text,
      text: reminder.text,
      to: `/self-reminders?entry=${encodeURIComponent(reminder.id)}`,
      archived: reminder.archived,
    });
  }
  return items.sort(
    (left, right) =>
      right.date.localeCompare(left.date) || right.timestamp.localeCompare(left.timestamp) || left.key.localeCompare(right.key),
  );
}
