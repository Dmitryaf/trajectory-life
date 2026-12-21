import { describe, expect, it } from 'vitest';
import { isArchivedReview } from '../periods';

describe('anniversary of a review period', () => {
  it('uses the entire week containing the anniversary', () => {
    expect(isArchivedReview('week', '2025-05-26', '2026-05-31')).toBe(true);
    expect(isArchivedReview('week', '2025-06-02', '2026-05-31')).toBe(false);
    expect(isArchivedReview('week', '2025-12-29', '2026-01-03')).toBe(false);
    expect(isArchivedReview('week', '2024-12-30', '2026-01-03')).toBe(true);
  });
  it('handles leap day and the month boundary', () => {
    expect(isArchivedReview('month', '2023-02-01', '2024-02-29')).toBe(true);
    expect(isArchivedReview('month', '2023-03-01', '2024-02-29')).toBe(false);
    expect(isArchivedReview('month', '2024-02-01', '2025-02-28')).toBe(true);
    expect(isArchivedReview('month', '2025-12-01', '2026-01-01')).toBe(false);
  });
});
