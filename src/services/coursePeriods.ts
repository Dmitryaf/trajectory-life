import { courseInPeriod, type CourseVersion } from '@/model/course';
import { addDays, formatMonthInterval } from './dates';

export function coursePeriods(courses: readonly CourseVersion[], start: string, end: string) {
  const groups: { from: string; to: string; versions: CourseVersion[] }[] = [];
  for (const version of courseInPeriod(courses, start, end)) {
    const from = version.date < start ? start : version.date;
    const previous = groups.at(-1);
    // Dates have day precision. Changes within one day share a single set of records.
    if (previous?.from === from) {
      previous.versions.push(version);
    } else {
      if (previous) {
        previous.to = addDays(from, -1);
      }
      groups.push({ from, to: end, versions: [version] });
    }
  }
  return groups;
}

export function monthCourseRows(courses: readonly CourseVersion[], start: string, end: string) {
  return coursePeriods(courses, start, end).flatMap(({ from, to, versions }) =>
    versions.map((version) => {
      const time =
        versions.length > 1 ? new Date(version.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
      return {
        version,
        from,
        to,
        when: formatMonthInterval(from, to) + (time ? ' · ' + time : ''),
        focus: version.focus || version.goal || version.direction || version.character || version.protect,
      };
    }),
  );
}
