import type { CabinSeason } from './cabinTime';

export const daylight = {
  morning: { sky: '#839ead', haze: '#fdebc8', halo: '#ffb07a', high: '#bda2a0', low: '#6d848b', deep: '#274451', water: '#80a9ac' },
  day: { sky: '#81bbce', haze: '#fff2d6', halo: '#ffe9a8', high: '#8ba1af', low: '#557f84', deep: '#233f43', water: '#5d9fa0' },
  evening: { sky: '#706e98', haze: '#ffc68b', halo: '#ff874c', high: '#ae7d85', low: '#605875', deep: '#303449', water: '#5f6b87' },
  night: { sky: '#17253f', haze: '#9ab9c5', halo: '#98bfde', high: '#516083', low: '#2d4960', deep: '#122335', water: '#2a5169' },
};
export const leaves = {
  winter: ['#e7e8da', '#b6c8ce', '#7c9a9f', '#43676e'],
  spring: ['#f6d5bd', '#e79587', '#a0af6b', '#577858'],
  summer: ['#e9c059', '#9cb351', '#58895e', '#2a6054'],
  autumn: ['#edb746', '#ce652c', '#af3d28', '#853929'],
} satisfies Record<CabinSeason, string[]>;

// Repeatable washes keep a date change from reshuffling the whole composition.
export function brush(c: CanvasRenderingContext2D, seed = 967) {
  const roll = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const tint = (x: number, y: number, u: number, v: number, ...colours: string[]) => {
    const wash = c.createLinearGradient(x, y, u, v);
    colours.forEach((value, i) => wash.addColorStop(i / (colours.length - 1), value));
    return wash;
  };
  type Paint = string | CanvasGradient;
  function path(d: string, fill: Paint, stroke = '', weight = 1) {
    const outline = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(outline);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = weight;
      c.stroke(outline);
    }
  }
  function oval(x: number, y: number, u: number, v: number, fill: Paint, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, u, v, angle, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }
  function glow(x: number, y: number, r: number, colour: string) {
    const light = c.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, colour);
    light.addColorStop(1, colour.slice(0, 7) + '00');
    oval(x, y, r, r, light);
  }
  function paper(w: number, h: number, density = 30) {
    const tile = document.createElement('canvas');
    tile.width = 196;
    tile.height = 196;
    const fibres = tile.getContext('2d')!;
    const grain = fibres.createImageData(196, 196);
    for (let i = 0; i < grain.data.length; i += 4) {
      const ink = roll() > 0.47 ? 255 : 24;
      grain.data[i] = ink;
      grain.data[i + 1] = ink;
      grain.data[i + 2] = ink;
      grain.data[i + 3] = roll() * density;
    }
    fibres.putImageData(grain, 0, 0);
    c.fillStyle = c.createPattern(tile, 'repeat')!;
    c.fillRect(0, 0, w, h);
  }
  function pine(x: number, y: number, h: number, ink: string, snow = false) {
    c.save();
    c.translate(x, y - h);
    c.scale(h / 100, h / 100);
    path('M0 0 L1.8 100 H-1.6Z', ink);
    for (let i = 0; i < 29; i++) {
      const direction = i % 2 ? 1 : -1;
      const top = i * 2.9;
      const span = direction * (top * 0.15 + 1) * (0.64 + roll());
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(0, top);
      for (let j = 1; j <= 9; j++) {
        const u = j / 9;
        c.lineTo(u * span, top + u * 11 + roll() * 3);
      }
      for (let j = 9; j >= 0; j--) {
        c.lineTo((j / 9) * span, top + 13 + roll() * 5);
      }
      c.fill();
      if (snow && i % 3 !== 0) {
        c.beginPath();
        c.moveTo(0, top + 3);
        c.quadraticCurveTo(span * 0.7, top + 8, span, top + 10);
        c.lineTo(span * 0.65, top + 12);
        c.lineTo(span * 0.32, top + 8);
        c.lineTo(0, top + 7);
        c.fillStyle = '#e6f4f39a';
        c.fill();
      }
    }
    c.restore();
  }
  function bough(season: CabinSeason, ink: string) {
    const paint = leaves[season];
    path('M0 78Q86 5 163 16Q236 26 298 -24L279 -24Q182 12 141 0Q91 -10 0 47Z', ink);
    for (let i = 0; i < 14; i++) {
      const x = i * 18,
        y = 57 - 0.44 * x + Math.sin(x * 0.03) * -12;
      const ex = x + 40 + roll() * 36,
        ey = y + 25 + roll() * 63;
      path(`M${x} ${y - 13} Q${ex - 33} ${y} ${ex} ${ey}`, '', ink, 1 + roll() * 2);
      for (let j = 0; j < 12; j++) {
        const u = j / 12;
        const a = x + (ex - x) * u;
        const b = y - 12 + u * u * (ey - y + 12);
        const angle = (j % 2 ? 1.45 : 0.23) + roll() * 0.65;
        const length = 8 + roll() * 17;
        c.save();
        c.translate(a, b);
        c.rotate(angle);
        c.scale(length / 22, length / 22);
        const colour = paint[Math.floor(roll() * 4)];
        if (season === 'winter') {
          path('M0 0 Q11 -8 19 -2 L28 0 Q17 1 4 4Z', colour + 'cd');
          if (roll() < 0.24) {
            oval(25, 1, 3.8, 3.8, '#ba4c2b');
          }
        } else {
          path('M0 0 Q10 -10 25 0Q12 10 0 0', colour + 'dd', ink + '8a', 0.6);
          path('M0 0Q11 -1 21 0', '', ink + 'aa', 0.7);
        }
        c.restore();
      }
    }
  }
  c.lineCap = 'round';
  c.lineJoin = 'round';
  return { c, roll, tint, path, oval, glow, paper, pine, bough };
}
export type Brush = ReturnType<typeof brush>;
