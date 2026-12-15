export type CabinPhase = 'morning' | 'day' | 'evening' | 'night';
export type CabinSeason = 'winter' | 'spring' | 'summer' | 'autumn';

const seasons: CabinSeason[] = ['winter', 'spring', 'summer', 'autumn'];
const phases: readonly [number, CabinPhase][] = [
  [5, 'morning'],
  [12, 'day'],
  [17, 'evening'],
  [23, 'night'],
];

export function cabinPhase(now: Date): CabinPhase {
  const hour = now.getHours();
  let phase: CabinPhase = 'night';
  for (const [start, name] of phases) {
    if (start > hour) {
      break;
    }
    phase = name;
  }
  return phase;
}

export function cabinSeason(date: string | undefined, now: Date): CabinSeason {
  const month = date ? Number(date.slice(5, 7)) : now.getMonth() + 1;
  return seasons[Math.floor((month % 12) / 3)] ?? 'winter';
}

export function nextCabinPhase(now: Date): number {
  const next = new Date(now);
  next.setHours(phases.find(([hour]) => hour > now.getHours())?.[0] ?? 29, 0, 0, 0);
  return next.getTime() - now.getTime();
}
