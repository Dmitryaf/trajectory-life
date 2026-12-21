import type { DailyEntry, ResultRecord } from '@/types';
import { unassignedResultArea } from '@/types';

// A day can belong to several topics. Two mentions on one day still count once.
export function topicDays(entries: DailyEntry[], results: ResultRecord[]) {
  const days = new Map<string, Set<string>>();
  function add(date: string, area: string) {
    if (!area || area === unassignedResultArea) {
      return;
    }
    const topics = days.get(date) ?? new Set<string>();
    topics.add(area);
    days.set(date, topics);
  }
  for (const entry of entries) {
    for (const area of entry.lifeAreas ?? []) {
      add(entry.date, area);
    }
  }
  for (const result of results) {
    add(result.date, result.area);
  }
  return days;
}
export function topicCount(days: Map<string, Set<string>>, month: string, topic: string) {
  const rows = Array.from(days).filter(([date]) => date.startsWith(month));
  return { total: rows.length, value: rows.length ? rows.filter(([, a]) => a.has(topic)).length : null };
}
