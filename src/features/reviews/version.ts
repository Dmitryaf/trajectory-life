import { normalizeMonthlyReview, normalizeWeeklyReview, type MonthlyReview, type WeeklyReview } from '@/types';

type Review = WeeklyReview | MonthlyReview;

export class ReviewChangedError extends Error {
  constructor() {
    super('Обзор изменился на другом устройстве. Выберите версию перед сохранением.');
    this.name = 'ReviewChangedError';
  }
}

function normalizedReview(review: Review | null | undefined) {
  if (!review) {
    return null;
  }
  return 'weekStart' in review ? normalizeWeeklyReview(review) : normalizeMonthlyReview(review);
}

export function sameReviewVersion(current: Review | null | undefined, expected: Review | null) {
  return JSON.stringify(normalizedReview(current)) === JSON.stringify(normalizedReview(expected));
}

export function assertReviewVersion(current: Review | undefined, expected: Review | null | undefined) {
  if (expected !== undefined && !sameReviewVersion(current, expected)) {
    throw new ReviewChangedError();
  }
}
