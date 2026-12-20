import type { CourseVersion } from '@/model/course';
import { coursePeriods } from '@/services/coursePeriods';
import type { LifeEventRecord, ResultRecord } from '@/types';

function recordLabel(record: ResultRecord | LifeEventRecord) {
  if (!('type' in record)) {
    return 'Итог';
  }
  return record.type === 'insight' ? 'Мысль' : 'Событие';
}

export function recordsForReview(
  courses: readonly CourseVersion[],
  start: string,
  end: string,
  results: readonly ResultRecord[],
  events: readonly LifeEventRecord[],
) {
  const periods = coursePeriods(courses, start, end);
  if (!periods.length) {
    return [];
  }
  const records = [...results.filter(inPeriod), ...events.filter(inPeriod)].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
  function inPeriod(row: { date: string }) {
    return row.date >= start && row.date <= end;
  }
  let cursor = 0;
  return periods.map((period) => {
    const latest = new Map<string, ResultRecord | LifeEventRecord>();
    while (cursor < records.length && records[cursor].date <= period.to) {
      const record = records[cursor++];
      if (record.date < period.from) {
        continue;
      }
      const kind = recordLabel(record);
      latest.delete(kind);
      latest.set(kind, record);
    }
    return { ...period, preview: [...latest].map(([label, record]) => ({ label, date: record.date, text: record.title || record.note })) };
  });
}
