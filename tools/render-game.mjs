// render-game.mjs — records REAL gameplay of Meteor Dodge (game/game.js) as
// raw video frames, using the same game code the browser page runs. No mocks:
// the simulation steps the game, the auto-player dashes by the same one-button
// rule a human uses, meteors fall, collisions happen, the score climbs.
//
// Usage: node tools/render-game.mjs | ffmpeg -f rawvideo -pix_fmt rgb24 \
//   -s 1080x1920 -r 30 -i - ... (frames go to stdout, logs to stderr)
// Node standard library only.

import { writeSync } from 'node:fs';
import {
  WORLD,
  createGame,
  step,
  playerX,
  autoPlayerAction,
  mulberry32,
} from '../game/game.js';

const W = WORLD.width;
const H = WORLD.height;
const FPS = 30;
const SECONDS = 15;
const FRAMES = FPS * SECONDS;
// Seed picked by simulating candidate seeds: with this one the auto-player's
// rest window (8.0-11.5s) produces a real death, a GAME OVER screen, a
// restart, and resumed play inside the clip.
const SEED = 20261219;

// ---------------------------------------------------------------- 5x7 font
const GLYPHS = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
};

// ------------------------------------------------------------- frame buffer
const frame = Buffer.alloc(W * H * 3);

// Background: vertical gradient, precomputed once (and a darkened copy for
// the GAME OVER overlay, so no per-pixel blending is needed per frame).
function buildBackground(darken) {
  const bg = Buffer.alloc(W * H * 3);
  const top = [11, 16, 48];
  const mid = [22, 11, 51];
  const bot = [42, 15, 56];
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    let c;
    if (t < 0.6) {
      const u = t / 0.6;
      c = top.map((v, i) => Math.round(v + (mid[i] - v) * u));
    } else {
      const u = (t - 0.6) / 0.4;
      c = mid.map((v, i) => Math.round(v + (bot[i] - v) * u));
    }
    if (darken) c = c.map((v) => Math.round(v * 0.45 + 4));
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      bg[o] = c[0];
      bg[o + 1] = c[1];
      bg[o + 2] = c[2];
    }
  }
  return bg;
}
const BG = buildBackground(false);
const BG_DARK = buildBackground(true);

// Stars: fixed positions from a seeded RNG, twinkling with time.
const starRand = mulberry32(777);
const STARS = Array.from({ length: 150 }, () => ({
  x: Math.floor(starRand() * W),
  y: Math.floor(starRand() * H),
  s: 2 + Math.floor(starRand() * 3),
  phase: starRand() * Math.PI * 2,
  speed: 1 + starRand() * 2,
}));

function px(x, y, r, g, b) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
  const o = (iy * W + ix) * 3;
  frame[o] = r;
  frame[o + 1] = g;
  frame[o + 2] = b;
}

function fillRect(x, y, w, h, [r, g, b]) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    let o = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      frame[o] = r;
      frame[o + 1] = g;
      frame[o + 2] = b;
      o += 3;
    }
  }
}

// Filled circle with a simple radial shade: inner colour at the centre,
// outer colour at the rim.
function fillCircle(cx, cy, radius, inner, outer) {
  const r = Math.max(1, Math.round(radius));
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    const t = Math.abs(dy) / r;
    for (let dx = -half; dx <= half; dx++) {
      const d = Math.sqrt(dx * dx + dy * dy) / r;
      const u = Math.min(1, d);
      const rr = Math.round(inner[0] + (outer[0] - inner[0]) * u);
      const gg = Math.round(inner[1] + (outer[1] - inner[1]) * u);
      const bb = Math.round(inner[2] + (outer[2] - inner[2]) * u);
      void t;
      px(cx + dx, cy + dy, rr, gg, bb);
    }
  }
}

// Scanline-filled triangle.
function fillTriangle(ax, ay, bx, by, cx, cy, color) {
  const pts = [
    [ax, ay],
    [bx, by],
    [cx, cy],
  ].sort((p, q) => p[1] - q[1]);
  const [top, mid, bot] = pts;
  const lerpX = (p, q, y) =>
    q[1] === p[1] ? p[0] : p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]);
  const y0 = Math.max(0, Math.ceil(top[1]));
  const y1 = Math.min(H - 1, Math.floor(bot[1]));
  for (let y = y0; y <= y1; y++) {
    const xa = y <= mid[1] ? lerpX(top, mid, y) : lerpX(mid, bot, y);
    const xb = lerpX(top, bot, y);
    const x0 = Math.max(0, Math.ceil(Math.min(xa, xb)));
    const x1 = Math.min(W - 1, Math.floor(Math.max(xa, xb)));
    for (let x = x0; x <= x1; x++) px(x, y, ...color);
  }
}

function drawText(str, centerX, y, scale, color) {
  const upper = String(str).toUpperCase();
  const charW = 6 * scale;
  const totalW = upper.length * charW - scale;
  let x = Math.round(centerX - totalW / 2);
  for (const ch of upper) {
    const glyph = GLYPHS[ch] || GLYPHS[' '];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === '1') {
          fillRect(x + col * scale, y + row * scale, scale, scale, color);
        }
      }
    }
    x += charW;
  }
}

function drawMeteor(m) {
  const cx = WORLD.lanes[m.lane];
  const cy = m.y;
  const r = m.radius;
  fillCircle(cx, cy, r, [255, 209, 102], [178, 58, 29]);
  // Craters, rotated with the meteor's spin so they visibly turn.
  const craters = [
    [-0.3, -0.1, 0.22],
    [0.25, 0.3, 0.16],
    [0.05, -0.42, 0.13],
  ];
  for (const [ox, oy, cr] of craters) {
    const cos = Math.cos(m.spin);
    const sin = Math.sin(m.spin);
    const rx = ox * cos - oy * sin;
    const ry = ox * sin + oy * cos;
    fillCircle(cx + rx * r, cy + ry * r, cr * r, [120, 40, 10], [90, 20, 0]);
  }
}

function drawPlayer(game, t) {
  // Dash afterimages.
  for (const g of game.trail) {
    fillTriangle(
      g.x, g.y - 58 * g.life,
      g.x - 46 * g.life, g.y + 40 * g.life,
      g.x + 46 * g.life, g.y + 40 * g.life,
      [55, 120, 160],
    );
  }
  const x = playerX(game);
  const y = WORLD.playerY;
  // Flame, flickering with time.
  const flick = 26 + Math.sin(t * 31) * 9;
  fillTriangle(x - 22, y + 34, x + 22, y + 34, x, y + 34 + flick + 40, [255, 150, 60]);
  // Ship: white outline (slightly larger triangle behind) + cyan body.
  fillTriangle(x, y - 64, x - 52, y + 46, x + 52, y + 46, [232, 251, 255]);
  fillTriangle(x, y - 58, x - 46, y + 40, x + 46, y + 40, [55, 230, 255]);
  fillTriangle(x, y - 58, x, y + 18, x - 46, y + 40, [30, 180, 220]);
}

function renderFrame(game, t) {
  if (game.alive) BG.copy(frame);
  else BG_DARK.copy(frame);

  // Stars.
  for (const s of STARS) {
    const bright = 0.35 + 0.65 * Math.abs(Math.sin(t * s.speed + s.phase));
    const v = Math.round(120 + 135 * bright);
    fillRect(s.x, s.y, s.s, s.s, [v, v, Math.min(255, v + 20)]);
  }

  // Lane guides.
  for (const x of WORLD.lanes) {
    for (let y = 0; y < H; y += 96) {
      fillRect(x - 2, y, 4, 52, [38, 44, 84]);
    }
  }

  for (const m of game.meteors) drawMeteor(m);
  drawPlayer(game, t);

  // HUD.
  drawText('METEOR DODGE', W / 2, 72, 7, [255, 255, 255]);
  drawText('SCORE', W / 2, 168, 5, [159, 180, 255]);
  drawText(String(game.score), W / 2, 218, 17, [255, 255, 255]);
  if (t < 2.5) {
    drawText('TAP = DASH LANE', W / 2, 1780, 5, [205, 214, 255]);
  }
  if (!game.alive) {
    drawText('GAME OVER', W / 2, 830, 13, [255, 93, 93]);
    drawText('SCORE ' + game.score, W / 2, 1000, 8, [255, 255, 255]);
    drawText('RESTARTING...', W / 2, 1140, 5, [159, 180, 255]);
  }
}

// ------------------------------------------------------------------- run it
const game = createGame(SEED);
let totalDeaths = 0;
let wasAlive = true;
for (let f = 0; f < FRAMES; f++) {
  const t = f / FPS;
  // The auto-player rests between 8.0s and 11.5s: the run is meant to show a
  // real death and restart, not a perfect run.
  const action = t >= 8.0 && t < 11.5 ? null : autoPlayerAction(game);
  step(game, 1 / FPS, action);
  if (wasAlive && !game.alive) {
    totalDeaths += 1;
    process.stderr.write(`frame ${f} t=${t.toFixed(2)}s GAME OVER score=${game.score}\n`);
  }
  wasAlive = game.alive;
  if (!game.alive && game.overTimer > WORLD.restartDelay) {
    // A new run replays the same seed, so the whole recording is deterministic.
    const fresh = createGame(SEED);
    Object.assign(game, fresh);
    wasAlive = true;
    process.stderr.write(`frame ${f} t=${t.toFixed(2)}s RESTART\n`);
  }
  renderFrame(game, t);
  writeSync(1, frame);
  if (f % 90 === 0) {
    process.stderr.write(`frame ${f}/${FRAMES} t=${t.toFixed(1)}s score=${game.score} alive=${game.alive}\n`);
  }
}
process.stderr.write(`done frames=${FRAMES} finalScore=${game.score} totalDeaths=${totalDeaths}\n`);
