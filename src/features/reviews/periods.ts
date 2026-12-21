import { addDays, previousAnniversary, endOfMonth, endOfWeek, startOfMonth, startOfWeek, todayKey } from '@/services/dates';

export type ReviewPeriod = 'week' | 'month';

// On 29 February the previous year's anniversary falls on 28 February.
export function isArchivedReview(period: ReviewPeriod, start: string, today = todayKey()) {
  const anniversary = previousAnniversary(today);
  return start <= (period === 'week' ? startOfWeek(anniversary) : startOfMonth(anniversary));
}

export function reviewOpensOn(period: ReviewPeriod, anchor: string) {
  return period === 'week' ? addDays(endOfWeek(anchor), -1) : addDays(endOfMonth(anchor), -2);
}

export function reviewPath(period: ReviewPeriod, anchor: string, openForm = false) {
  return `/${period}?${period}=${anchor}${openForm ? `#${period}-review` : ''}`;
}
