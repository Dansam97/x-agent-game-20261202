// Meteor Dodge — a tiny one-button dodger built from ONE prompt in this session.
// The prompt: "Build me a tiny browser game: a one-button dodger — tap or press
// SPACE to dash between lanes and dodge the falling meteors. Score = meteors dodged."
//
// Pure game logic: no DOM, no browser APIs here, so the exact same code drives
// the playable page (game.html) and the frame renderer (tools/render-game.mjs)
// that recorded the real gameplay for the video. Deterministic given a seed.

export const WORLD = {
  width: 1080,
  height: 1920,
  lanes: [270, 540, 810], // x centres of the three lanes
  playerY: 1650,
  playerRadius: 52,
  meteorRadius: 58,
  baseFallSpeed: 430, // px per second
  speedPerDodge: 14, // fall speed gained per dodged meteor
  maxFallSpeed: 1150,
  baseSpawnInterval: 0.95, // seconds between meteors
  minSpawnInterval: 0.45,
  dashCooldown: 0.18, // seconds between dashes
  restartDelay: 1.2, // seconds on the GAME OVER screen before auto-restart
};

// Small seeded RNG so a run can be replayed exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(seed = 20261202) {
  const rand = mulberry32(seed);
  return {
    seed,
    rand,
    time: 0,
    lane: 1, // player starts in the centre lane (0, 1, 2)
    dashTimer: 0, // cooldown left
    dashAnim: 0, // 0..1 progress of the dash slide animation
    dashFromX: WORLD.lanes[1],
    meteors: [], // { lane, y, speed, radius, spin, spinSpeed }
    spawnTimer: 0.6,
    dodged: 0,
    score: 0,
    alive: true,
    overTimer: 0,
    deaths: 0,
    trail: [], // afterimages of the player while dashing: { x, y, life }
  };
}

function fallSpeed(game) {
  return Math.min(
    WORLD.maxFallSpeed,
    WORLD.baseFallSpeed + game.dodged * WORLD.speedPerDodge,
  );
}

function spawnInterval(game) {
  return Math.max(
    WORLD.minSpawnInterval,
    WORLD.baseSpawnInterval - game.dodged * 0.008,
  );
}

// One button, one action: dash to the NEXT lane (left -> centre -> right -> left).
// The player times the press; that is the whole control scheme.
export function dash(game) {
  if (!game.alive || game.dashTimer > 0) return false;
  game.dashFromX = WORLD.lanes[game.lane];
  game.lane = (game.lane + 1) % WORLD.lanes.length;
  game.dashTimer = WORLD.dashCooldown;
  game.dashAnim = 0;
  return true;
}

export function playerX(game) {
  const target = WORLD.lanes[game.lane];
  if (game.dashAnim >= 1) return target;
  // Ease the slide from the old lane to the new one.
  const t = game.dashAnim * game.dashAnim * (3 - 2 * game.dashAnim);
  return game.dashFromX + (target - game.dashFromX) * t;
}

function spawnMeteor(game) {
  // Never spawn two meteors in the same lane back to back at the same height:
  // always leave at least one lane open so the run stays winnable.
  let lane = Math.floor(game.rand() * 3);
  const last = game.meteors[game.meteors.length - 1];
  if (last && last.y < 120 && last.lane === lane) {
    lane = (lane + 1 + Math.floor(game.rand() * 2)) % 3;
  }
  game.meteors.push({
    lane,
    y: -90,
    speed: fallSpeed(game) * (0.9 + game.rand() * 0.25),
    radius: WORLD.meteorRadius * (0.85 + game.rand() * 0.3),
    spin: game.rand() * Math.PI * 2,
    spinSpeed: (game.rand() - 0.5) * 4,
  });
}

// Advance the game by dt seconds. `action` is "dash" or null.
export function step(game, dt, action) {
  game.time += dt;
  if (game.dashTimer > 0) game.dashTimer -= dt;
  if (game.dashAnim < 1) game.dashAnim = Math.min(1, game.dashAnim + dt / 0.16);

  // Fade the dash afterimages.
  for (const ghost of game.trail) ghost.life -= dt * 3;
  game.trail = game.trail.filter((g) => g.life > 0);
  if (game.dashAnim < 1 && game.dashAnim > 0) {
    game.trail.push({ x: playerX(game), y: WORLD.playerY, life: 0.55 });
    if (game.trail.length > 14) game.trail.shift();
  }

  if (!game.alive) {
    game.overTimer += dt;
    return game;
  }

  if (action === 'dash') dash(game);

  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) {
    spawnMeteor(game);
    game.spawnTimer = spawnInterval(game);
  }

  const px = playerX(game);
  const py = WORLD.playerY;
  for (const m of game.meteors) {
    m.y += m.speed * dt;
    m.spin += m.spinSpeed * dt;
    if (m.y > py + 140) {
      // It passed the player: one more dodge on the scoreboard.
      m.counted = true;
    }
  }
  // Score the meteors that just passed, then drop them off the bottom.
  const survivors = [];
  for (const m of game.meteors) {
    if (m.y > py + 140) {
      if (m.counted && !m.scored) {
        m.scored = true;
        game.dodged += 1;
        game.score = game.dodged;
      }
      continue; // off the bottom, remove it
    }
    survivors.push(m);
  }
  game.meteors = survivors;

  // Collision: circles that overlap end the run.
  for (const m of game.meteors) {
    const dx = WORLD.lanes[m.lane] - px;
    const dy = m.y - py;
    const hit = WORLD.playerRadius + m.radius - 14;
    if (dx * dx + dy * dy < hit * hit) {
      game.alive = false;
      game.overTimer = 0;
      game.deaths += 1;
      break;
    }
  }
  return game;
}

// A tiny auto-player used ONLY to record the video: it watches the nearest
// meteor headed for the player's lane and dashes when impact is close.
// It plays by the same one-button rule a human uses (dash cycles lanes).
export function autoPlayerAction(game) {
  if (!game.alive || game.dashTimer > 0) return null;
  const px = playerX(game);
  const py = WORLD.playerY;
  let threat = null;
  for (const m of game.meteors) {
    if (m.y < py - 620 || m.y > py) continue;
    if (WORLD.lanes[m.lane] !== WORLD.lanes[game.lane]) continue;
    const timeToImpact = (py - m.y) / m.speed;
    if (!threat || timeToImpact < threat.timeToImpact) {
      threat = { m, timeToImpact };
    }
  }
  if (!threat || threat.timeToImpact > 0.62) return null;
  // The dash cycles lanes: check the lane we would land in is not itself
  // about to be hit; if it is, wait for the next frame and try again.
  const nextLane = (game.lane + 1) % 3;
  for (const m of game.meteors) {
    if (WORLD.lanes[m.lane] !== WORLD.lanes[nextLane]) continue;
    if (m.y < py - 420 || m.y > py + 40) continue;
    return null;
  }
  void px;
  return 'dash';
}
