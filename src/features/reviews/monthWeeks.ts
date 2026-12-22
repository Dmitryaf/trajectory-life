import { addDays, endOfMonth } from '@/services/dates';
import type { WeeklyReview } from '@/types';
import { weeklyDecisionText } from './decisionText';

export function monthWeekReviews(reviews: WeeklyReview[], start: string, end: string) {
  return reviews
    .filter((review) => {
      const coveredEnd = review.coveredThrough || addDays(review.weekStart, 6);
      return review.weekStart <= end && coveredEnd >= start;
    })
    .map((review) => {
      const fields = [
        { label: 'Впечатление от недели', text: review.impression },
        { label: weeklyDecisionText(review) ? 'Ваше решение' : 'После обзора', text: review.nextLever },
        { label: 'Проверка прежнего решения', text: review.previousPlanOutcome },
        { label: 'Что помогало', text: review.support },
        { label: 'Что мешало', text: review.obstacle },
        { label: 'Что влияло на неделю', text: review.stateContext },
        { label: 'План на следующую неделю', text: review.ifThenPlan },
        ...review.highlights.map((text) => ({ label: 'Важное за неделю', text })),
        ...review.results.map((text) => ({ label: 'Итог', text })),
      ].filter((field) => field.text.trim());
      const weekEnd = addDays(review.weekStart, 6);
      const anchor = review.weekStart < start ? start : review.weekStart;
      return { review, fields, weekEnd, anchor, crossesMonth: review.weekStart < start || weekEnd > endOfMonth(start) };
    })
    .filter((week) => week.fields.length > 0)
    .sort((a, b) => a.review.weekStart.localeCompare(b.review.weekStart));
}
