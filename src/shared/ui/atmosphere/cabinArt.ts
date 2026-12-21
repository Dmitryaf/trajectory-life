import type { CabinPhase, CabinSeason } from './cabinTime';
import { brush, daylight, type Brush } from './watercolour';
import { paintLake } from './shoreline';
import { writingTable } from './writingTable';

export const cabinWidth = 1000;
export const cabinHeight = 350;
const ink = '#362c31';
function cottage({ c, path, tint, glow, pine, roll, oval }: Brush, season: CabinSeason, night: boolean) {
  c.save();
  c.translate(520, 115);
  for (let i = 0; i < 20; i++) {
    pine(80 + roll() * 125, 51 + roll() * 10, roll() * 67 + 55, night ? '#233147' : '#264343', season === 'winter');
  }
  path('M-42 74L148 45L320 34V85Q110 69 -41 82Z', season === 'winter' ? '#dce4df' : '#8c8e54');
  path('M0 74V28L44 -18L87 29V69Z', tint(0, 7, 5, 74, '#903d29', '#aa5b38', '#df9951'), ink, 2);
  path('M87 69V29L144 21V63Z', '#69433a', ink, 2);
  for (let i = 0; i < 7; i++) {
    const y = 70 - i * 6;
    path(`M0 ${y}l87 -5 57 -6`, '', ink + '8c', 1);
  }
  path('M-12 35L41 -27L107 -31L156 21L83 31L40 -14L-5 37Z', '#4a3641', ink, 2);
  path('M42 -27L107 -31L156 19L84 26Z', season === 'winter' ? '#fbf8e6' : '#b55732', ink, 1.3);
  path('M-11 34L41 -26L86 29L153 21', '', season === 'winter' ? '#fcf2d8' : '#e69b68', 4);
  path('M94 -12V-44H109V-13Z', '#90523d', ink, 2);
  path('M92 -45V-40L112 -41V-46Z', '#bf6847', ink);
  path('M36 71V35H54V70Z', ink);
  for (const [x, y] of [
    [9, 36],
    [61, 34],
    [100, 32],
    [125, 29],
    [33, 9],
  ]) {
    path(`M${x} ${y}l15 -1v17l-15 1Z`, night ? '#ffd882' : '#f3c878', ink, 2.4);
    path(`M${x + 7.5} ${y}v17m-7.5 -8h15`, '', ink, 1.6);
    if (night) {
      glow(x + 7, y + 7, 31, '#ffb835bd');
    }
  }
  path('M-56 81L104 70M-47 82V92M-17 79V90M13 78V87', '', ink, 3);
  for (let i = 0; i < 80; i++) {
    oval(roll() * 142, 86 + roll() * 25, roll() * 15, 1, night ? '#ffbf624f' : '#9e431f26');
  }
  c.restore();
}

export function paintCabin(c: CanvasRenderingContext2D, phase: CabinPhase, season: CabinSeason, compact: boolean) {
  const p = brush(c);
  const { path, bough, pine, tint, roll, paper } = p;
  const { deep } = daylight[phase];
  const night = phase === 'night';
  paintLake(p, cabinWidth, 198, phase, season);
  cottage(p, season, night || phase === 'evening');
  path('M-20 177Q120 186 264 252Q122 241 0 263Z', deep);
  for (let i = 0; i < 27; i++) {
    const x = roll() * 219;
    pine(x, 194 + Math.pow(x / 32, 2), roll() * 122 * (1 - x / 230) + 16, deep, season === 'winter');
  }
  path('M1010 59L903 131Q852 199 782 196L817 352H1010Z', deep);
  for (let i = 0; i < 24; i++) {
    pine(800 + roll() * 210, 287, 100 + roll() * 155, deep, season === 'winter');
  }
  c.save();
  c.translate(1012, -45);
  c.scale(-1.28, 1.58);
  c.rotate(0.19);
  bough(season, deep);
  c.restore();
  c.save();
  c.translate(-1, -8);
  c.rotate(-0.08);
  bough(season, deep);
  c.restore();
  if (!compact) {
    writingTable(p);
  }
  c.fillStyle = tint(0, 137, 0, 350, '#23243400', night ? '#11203f73' : '#6730292d');
  c.fillRect(0, 0, cabinWidth, cabinHeight);
  paper(cabinWidth, cabinHeight);
}

export function paintCabinMotion(c: CanvasRenderingContext2D, tick: number, phase: CabinPhase, season: CabinSeason, compact: boolean) {
  c.clearRect(0, 0, cabinWidth, cabinHeight);
  const { path, oval, roll, glow } = brush(c);
  const t = tick * 0.08;
  for (let i = 0; i < 24; i++) {
    const opacity = 0.38 + Math.sin(t * 1.5 + i * 7) * 0.29;
    c.globalAlpha = opacity;
    const x = 292 + roll() * 300 + Math.sin(i + t * 0.8) * 13;
    oval(x, 200 + roll() * (compact ? 92 : 36), roll() * 19, 0.92, phase === 'night' ? '#bde7ff' : '#ffefbd');
  }
  if (season === 'winter') {
    for (let i = 0; i < 56; i++) {
      const r = roll() * 2.2 + 0.65;
      c.globalAlpha = roll() * 0.75;
      oval(roll() * 1000 + Math.sin(t * 0.6 + i) * 16, (roll() * 350 + t * r * 8) % 350, r, r, '#fff9ec');
    }
  }
  // Light from the windows breaks up in the ripples below the jetty.
  if (phase === 'night' || phase === 'evening') {
    c.globalAlpha = 0.45 + Math.sin(t * 0.86) * 0.12;
    glow(589, 156, 35, '#ffc06494');
    for (let i = 0; i < 16; i++) {
      const row = i % 8;
      const wave = Math.sin(t * 1.75 - row * 0.58);
      c.globalAlpha = (0.32 + wave * 0.19) * (1 - row / 10);
      oval((i < 8 ? 589 : 627) + wave * 3, 202 + row * (compact ? 6 : 2), 8 + wave * 4, 1, '#ffcd79');
    }
  }
  const steam = (x: number, y: number, height: number) => {
    for (let i = 0; i < 3; i++) {
      const wave = Math.sin(t * 1.28 + i * 2.7) * 15;
      const start = x + i * 7;
      const breath = (t / 4.8 + i / 3) % 1;
      c.globalAlpha = Math.sin(breath * Math.PI) * (season === 'winter' ? 0.32 : 0.22);
      path(
        `M${start} ${y}c${-wave} -18 ${22 + wave} -38 ${wave - 5} -${height * (0.7 + breath * 0.55)}`,
        '',
        phase === 'night' ? '#fff5d5' : '#ffffff',
        2 + breath * 5,
      );
    }
  };
  steam(615, 64, 78);
  if (!compact) {
    steam(726, 200, 74);
  }
  c.globalAlpha = 1;
}
