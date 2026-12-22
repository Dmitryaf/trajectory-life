import type { CabinPhase, CabinSeason } from './cabinTime';
import { brush, daylight, leaves, type Brush } from './watercolour';

function ridge({ c, roll, tint, oval }: Brush, w: number, h: number, ink: string, distance: number) {
  const line = () => {
    const nodes = [];
    for (let i = 0; i < 14; i++) {
      nodes.push((0.06 + roll() * 0.24) * h * distance);
    }
    return nodes;
  };
  const heights = line();
  function sample(x: number) {
    const u = (x / w) * 12;
    const i = Math.floor(u);
    return h - (heights[i] * (1 - u + i) + heights[i + 1] * (u - i));
  }
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x < w; x += 2) {
    c.lineTo(x, sample(x) + roll() * 2);
  }
  c.lineTo(w, sample(w));
  c.lineTo(w, h);
  c.closePath();
  c.fillStyle = tint(0, h * 0.5, 0, h, ink, ink + '5b');
  c.fill();
  for (let i = 0; i < w / 3; i++) {
    const x = w * roll(),
      y = sample(x);
    oval(x, y + 5 + roll() * (h - y), 3 + roll() * 12, roll() * 26, ink + '19', 0.58);
    if (distance < 1) {
      const tip = y - 4 - roll() * 13;
      c.beginPath();
      c.moveTo(x, tip);
      c.lineTo(x - 3, y + 6);
      c.lineTo(x + 3, y + 6);
      c.fillStyle = ink + '8e';
      c.fill();
    }
  }
}

export function paintLake(p: Brush, w: number, h: number, phase: CabinPhase, season?: CabinSeason) {
  const { c, tint, glow, roll, oval, path } = p;
  const pal = daylight[phase];
  const sun = w * 0.419;
  const night = phase === 'night';
  const level = phase === 'day' ? h * 0.28 : h * 0.41;
  c.fillStyle = tint(0, 0, 0, h, pal.sky, pal.haze, pal.halo);
  c.fillRect(0, 0, w, h);
  glow(sun, level, h * 0.92, pal.halo + 'ea');
  for (let i = 0; i < 37; i++) {
    const x = w * roll(),
      y = h * 0.63 * roll();
    for (let j = 0; j < 7; j++) {
      oval(x + roll() * 90, y + roll() * 8, roll() * 79, roll() * 6, night ? '#f6ead408' : '#fff3d924', -0.046);
    }
  }
  if (night) {
    for (let i = 0; i < 95; i++) {
      oval(roll() * w, roll() * h * 0.6, roll() * 1.5, roll() * 1.5, '#fff6d8c9');
    }
  }
  glow(sun, level, h * 0.33, '#fff9cead');
  oval(sun, level, h * 0.115, h * 0.115, '#fff8dd');
  ridge(p, w, h, pal.high, 1.77);
  ridge(p, w, h, pal.low, 1.12);
  ridge(p, w, h, pal.low, 0.58);
  c.fillStyle = tint(0, h, 0, h * 1.63, pal.haze, pal.water, pal.deep);
  c.fillRect(0, h, w, h);
  for (let i = 0; i < 720; i++) {
    const x = roll() * w,
      y = h * (1 + roll() * 0.72);
    const white = Math.abs(sun - x) < roll() * h * 0.22;
    const reflection = roll() < 0.6 ? pal.water + '5c' : '#fff9dd54';
    oval(x, y, roll() * h * 0.12, roll() * 0.9, white ? '#fffbd7ac' : reflection);
  }
  for (let i = 0; i < 3; i++) {
    c.save();
    c.translate(w * 0.26 - i * 24, h * 0.28 + Math.sin(1.7 * i) * 13);
    c.rotate(-0.27 + i * 0.34);
    c.scale(1.25 - i * 0.2, 1.25 - i * 0.2);
    path('M-9 -3Q-3 -4 0 0Q4 -6 9 -5Q4 -4 0 3Q-4 -2 -9 -3', pal.deep);
    c.restore();
  }
  if (!season) {
    return;
  }
  const land = season === 'winter' ? '#dce4df' : pal.deep;
  c.save();
  c.translate(w * 0.55, h);
  c.scale(w / 1000, h / 220);
  path('M-39 4 Q80 -31 246 -34L510 -65V37Q299 7 -39 10Z', pal.deep);
  path('M-38 4 Q84 -38 258 -37 L470 -81V-20Q65 -1 -38 4', land);
  for (let i = 0; i < 49; i++) {
    const x = roll() * 440;
    p.pine(x, -x * 0.091, 16 + roll() * 80 * (0.38 + x / 355), i % 4 ? pal.deep : pal.low, season === 'winter');
  }
  c.restore();
}

export function paintShoreline(sky: HTMLCanvasElement, bank: HTMLCanvasElement, phase: CabinPhase, season: CabinSeason, dark: boolean) {
  const w = sky.width,
    h = sky.height;
  const backdrop = brush(sky.getContext('2d')!);
  paintLake(backdrop, w, h * 0.62, phase);
  const veil = dark
    ? { morning: '#12233070', day: '#1223304d', evening: '#201e3666', night: '#12233097' }
    : { morning: '#ffe6bc45', day: '#f6ead436', evening: '#ffd29931', night: '#182b4033' };
  backdrop.c.fillStyle = veil[phase];
  backdrop.c.fillRect(0, 0, w, h);
  backdrop.paper(w, h, 14);
  const { c, roll, oval, bough, pine, paper } = brush(bank.getContext('2d')!);
  const pal = daylight[phase];
  for (const dir of [1, -1]) {
    c.save();
    c.translate(dir === 1 ? 0 : w, 0);
    c.scale(dir, 1);
    c.globalAlpha = dark ? 0.49 : 0.43;
    for (let i = 0; i < 12; i++) {
      const x = roll() * w * 0.18;
      const y = h * (0.657 + roll() * 0.02) + x * 0.325;
      pine(x, y, h * (0.1 + roll() * 0.22), pal.deep, season === 'winter');
      oval(x, y + 4, roll() * 52, roll() * 4, pal.low);
    }
    c.beginPath();
    c.moveTo(0, h * 0.626);
    for (let i = 0; i < 180; i++) {
      const progress = i / 180;
      c.lineTo(progress * w * 0.23, h * (0.626 + Math.pow(progress, 1.3) * 0.131) + roll() * 8);
    }
    c.quadraticCurveTo(w * 0.08, h * 0.825, 0, h * 0.79);
    c.fillStyle = pal.deep;
    c.fill();
    c.translate(0, h);
    c.scale(1, -1);
    c.fillStyle = pal.deep;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w * 0.23, 0);
    c.quadraticCurveTo(w * 0.08, h * 0.07, 0, h * 0.22);
    c.fill();
    for (let j = 0; j < 56; j++) {
      const x = roll() * w * 0.19;
      const y = (1 - x / (w * 0.19)) * h * roll() * 0.26;
      const angle = roll() - 0.55;
      c.save();
      c.translate(x, 0);
      c.rotate(angle);
      c.fillStyle = pal.deep;
      c.fillRect(0, 0, 1.6, y);
      for (let i = 0; i < 9; i++) {
        const side = i % 2 ? 1 : -1;
        oval(side * 8, y - i * 10, 13, 4, leaves[season][j % 4], side * 0.69);
      }
      c.restore();
    }
    c.restore();
  }
  c.save();
  c.globalAlpha = 0.72;
  c.scale(w / 1250, h / 695);
  bough(season, pal.deep);
  c.restore();
  c.save();
  c.translate(w, h * 0.047);
  c.rotate(-0.62);
  c.scale(-w / 1120, h / 660);
  c.globalAlpha = 0.69;
  bough(season, pal.deep);
  c.restore();
  c.globalCompositeOperation = 'source-atop';
  paper(w, h, 15);
}
