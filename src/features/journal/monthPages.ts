import { courseDescription, courseHeadline } from '@/model/course';
import { monthCourseRows } from '@/services/coursePeriods';
import { endOfMonth, formatDate } from '@/services/dates';
import { journalFeed, journalItemDate, journalPreview } from './journalFeed';

type Data = Parameters<typeof journalFeed>[0];

export function monthsWithEntries(data: Data) {
  const keys = new Set(data.dailyEntries.map((entry) => entry.date.slice(0, 7)));
  for (const item of journalFeed(data)) {
    if (!item.archived) {
      keys.add(item.date.slice(0, 7));
    }
  }
  return keys;
}

export function monthPage(data: Data, start: string, through = endOfMonth(start)) {
  const end = through < endOfMonth(start) ? through : endOfMonth(start);
  const items = journalFeed(data)
    .filter((row) => row.type !== 'course' && !row.archived && row.date >= start && row.date <= end)
    .reverse()
    .map((row) => journalPreview(row, ''));
  const versions = monthCourseRows(data.courses ?? [], start, end);
  const courses = versions.map(({ version: v, from, to, when, focus }, index) => {
    const previous = versions[index - 1]?.version;
    return {
      id: v.id,
      title: v.date < start ? 'На начало месяца' : courseHeadline(v, previous),
      from,
      through: to,
      date: when,
      focus,
      text: previous
        ? courseDescription(v, previous)
        : [v.focus, v.protect, v.direction, v.character, v.goal, v.date >= start ? v.reason : null].filter(Boolean).join(' · '),
      to: '/course?version=' + encodeURIComponent(v.id) + '&date=' + v.date,
    };
  });
  const marked = new Set(items.filter((item) => item.type === 'day' || item.type === 'sleep').map((item) => item.date));
  const otherDays = data.dailyEntries
    .filter((entry) => entry.date >= start && entry.date <= end && !marked.has(entry.date))
    .map((entry) => ({
      key: 'day:' + entry.date,
      label: 'Запись дня',
      date: entry.date,
      text: formatDate(entry.date, { weekday: 'long' }),
      to: '/today?date=' + entry.date,
      when: formatDate(entry.date),
    }));
  const records = items
    .map((item) => ({
      key: item.key,
      label: item.label,
      date: item.date,
      when: journalItemDate(item),
      to: item.to,
      text: item.title || item.text || 'Открыть запись',
    }))
    .concat(otherDays)
    .sort((a, b) => a.date.localeCompare(b.date));
  return { end, courses, records, empty: records.length === 0 && !versions.some(({ version }) => version.date >= start) };
}
