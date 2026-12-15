import type { Brush } from './watercolour';

const ink = '#362c31';
function notebook({ path, tint, roll, c }: Brush) {
  c.save();
  c.translate(310, 268);
  c.rotate(-0.05);
  path('M7 3L136 -9L248 -3L328 58L160 85L-55 54Z', '#784636', ink, 3);
  path('M5 -4L247 -10L323 53L165 79L-47 51Z', '#c7955a', ink);
  for (let i = 4; i >= 0; i--) {
    c.save();
    c.translate(-i * 0.5, i * 2);
    path(
      'M12 -11 Q98 -29 140 -7 Q182 -29 247 -18L309 37Q224 28 163 66Q90 26 -41 38Z',
      tint(0, 0, 18, 53, '#fff1c8', '#f8dfac', '#dbac7a'),
      ink,
      1,
    );
    c.restore();
  }
  path('M12 -11 Q95 -38 140 -7L163 66 Q95 14 -41 38Z', tint(0, 0, 156, 15, '#fcdfa7', '#fff8db', '#f4e3ba', '#bf8d63'), ink);
  path('M140 -7 Q181 -37 247 -18L309 37Q222 22 163 66Z', tint(151, 3, 242, -44, '#e1ba80', '#ffefbf', '#fff6d8'), ink);
  path('M143 -7L164 67 L141 95 L140 85L125 92L155 65Z', '#9b3930', ink, 0.65);
  for (let i = 0; i < 8; i++) {
    const y = -9 + i * 5;
    for (let j = 0; j < 20; j++) {
      const x = 27 + j * 4.8 - i * 2;
      path(`M${x} ${y + Math.pow((x - 60) * 0.055, 2)}q3 ${roll() * 6 - 4} 6 ${roll() * 4 - 2}`, '', '#82695ca1', 0.84);
    }
  }
  c.translate(185, 32);
  c.rotate(-0.27);
  path('M0 0 L19 -5H111Q126 -3 111 6H21Z', ink);
  path('M1 0L16 -4L23 1L16 5Z', '#f4b967', ink, 0.7);
  path('M17 0H107', '', '#f8db94', 1.8);
  path('M76 -5V5M80 -5V5M88 -6H110', '', '#daa255', 2.4);
  c.restore();
}
function mug({ c, path, tint, oval, roll }: Brush) {
  c.save();
  c.translate(690, 209);
  c.rotate(0.045);
  oval(44, 94, 105, 19, '#432b2b58');
  path('M98 8 C175 -25 164 83 92 77L92 63C141 70 153 4 100 23Z', '#3c5a5a', ink, 3);
  path('M100 9 C160 -16 170 69 98 72', '', '#e9c57e', 3);
  path(
    'M-3 -1 Q-2 92 18 95Q54 111 90 91Q106 81 110 -2Z',
    tint(0, 0, 115, 2, '#b7bda0', '#659592', '#335d63', '#203d47', '#25484e'),
    ink,
    3,
  );
  path('M7 12Q8 71 19 83M12 18Q15 47 17 51', '', '#fff2be8a', 3);
  for (let i = 0; i < 120; i++) {
    oval(11 + roll() * 83, 15 + roll() * 66, roll() * 1.8, roll() * 1.6, i % 2 ? '#f5d89447' : '#191e3347');
  }
  oval(53, -2, 58, 14, ink);
  oval(53, -2, 56, 12, '#d58c45');
  oval(53, -1, 53, 10, tint(0, -11, 0, 9, '#876141', '#f7d290'));
  oval(53, 3, 47, 6, '#4e2c29');
  oval(27, 1, 16, 1.3, '#f9ba74');
  path('M46 81Q67 65 65 29M44 76L36 62M55 68L76 60M61 53L47 40', '', '#f4d49b', 1.3);
  for (const [x, y, a] of [
    [37, 62, 1],
    [48, 42, 1],
    [72, 61, -0.45],
    [66, 31, -1.3],
    [70, 48, -0.79],
  ]) {
    oval(x, y, 9, 3, '#f7d6a0', a);
  }
  c.restore();
}
export function writingTable(p: Brush) {
  const { path, tint, oval, roll } = p;
  path('M0 329L1010 235V375H0Z', tint(0, 286, 3, 354, '#b77746', '#e9af6c', '#a55f44'), ink, 2);
  for (let i = 0; i < 190; i++) {
    const x = roll() * 1010;
    oval(x, 329 - x * 0.09 + roll() * 120, roll() * 78, roll() * 1.4, i % 2 ? '#712c204d' : '#fff4c647', -0.078);
  }
  oval(483, 316, 236, 30, '#50282772', -0.07);
  notebook(p);
  mug(p);
}
