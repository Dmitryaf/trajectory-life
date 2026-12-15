import { describe, expect, it } from 'vitest';
import { cabinPhase, cabinSeason, nextCabinPhase } from './cabinTime';

describe('cabin atmosphere', () => {
  it('changes at the same local boundaries as Orbit', () => {
    expect([0, 4, 5, 11, 12, 16, 17, 22, 23].map((hour) => cabinPhase(new Date(2026, 11, 15, hour)))).toEqual([
      'night',
      'night',
      'morning',
      'morning',
      'day',
      'day',
      'evening',
      'evening',
      'night',
    ]);
    expect(nextCabinPhase(new Date(2026, 11, 15, 16, 59, 59, 950))).toBe(50);
    expect(nextCabinPhase(new Date(2026, 11, 15, 23, 30))).toBe(5.5 * 60 * 60_000);
  });

  it('uses the date being viewed even when the current local month is different', () => {
    const now = new Date(2026, 8, 1);
    expect(['2026-01-31', '2026-03-01', '2026-08-31', '2026-11-30', '2026-12-01'].map((date) => cabinSeason(date, now))).toEqual([
      'winter',
      'spring',
      'summer',
      'autumn',
      'winter',
    ]);
    expect(cabinSeason(undefined, now)).toBe('autumn');
  });
});
