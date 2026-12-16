import { courseInPeriod, courseDescription, courseHeadline } from '@/model/course';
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

export function monthPage(data: Data, start: string) {
  const end = endOfMonth(start);
  const items = journalFeed(data)
    .filter((row) => row.type !== 'course' && !row.archived && row.date >= start && row.date <= end)
    .reverse()
    .map((row) => journalPreview(row, ''));
  const versions = courseInPeriod(data.courses ?? [], start, end);
  const courses = versions.map((v, index) => {
    const previous = versions[index - 1];
    return {
      id: v.id,
      title: v.date < start ? 'На начало месяца' : courseHeadline(v, previous),
      date: v.date < start ? '' : formatDate(v.date),
      text: previous
        ? courseDescription(v, previous)
        : [v.focus, v.protect, v.direction, v.character, v.goal, v.reason].filter(Boolean).join(' · '),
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
  return { courses, records, empty: records.length === 0 && !versions.some((v) => v.date >= start) };
}
