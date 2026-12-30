// Deterministic set-ups for stills and demos (?shot=cover|aim|takeout|end). Each returns
// a full game snapshot so the renderer can draw a representative moment of a match:
// stones from both teams in the house, a brush trail, the scoreboard and the end state.

import { RINK } from './config.js';
import { makeStone } from './physics.js';
import { createMatch } from './rules.js';

function stone(id, team, x, y, extra = {}) {
  return { ...makeStone(id, team, x, y), ...extra };
}

function brushTrail(x0, x1, y0, y1, curl = 1) {
  const segs = [];
  const count = 26;
  for (let i = 0; i < count; i += 1) {
    const t0 = i / count;
    const t1 = (i + 1) / count;
    const wob = (t) => Math.sin(t * 9) * 0.05;
    const px = (t) => x0 + (x1 - x0) * t;
    const py = (t) => y0 + (y1 - y0) * t + curl * wob(t) * (1 - t);
    segs.push({
      x0: px(t0),
      y0: py(t0),
      x1: px(t1),
      y1: py(t1),
      life: 1.5 * (1 - t0 * 0.55),
      maxLife: 1.6,
    });
  }
  return segs;
}

// Four Crimson and three Gold stones already resting, in throwing order for a Gold
// hammer end (Crimson throws first): the Gold house is lying two.
function houseStones() {
  return [
    stone(1, 1, 41.55, -0.32, { rot: 0.4 }),
    stone(2, 0, 41.18, 0.22, { rot: 1.2 }),
    stone(3, 0, 40.68, -0.48, { rot: 2.1 }),
    stone(4, 1, 40.72, 0.82, { rot: 0.9 }),
    stone(5, 0, 37.55, 0.42, { rot: 1.7 }),
    stone(6, 1, 36.85, -0.38, { rot: 2.6 }),
    stone(7, 1, 41.9, 0.98, { rot: 0.2 }),
  ];
}

export function buildScenario(name, seed = 1) {
  const match = createMatch(seed);
  const base = {
    name,
    seed,
    match,
    time: 0,
    trail: [],
    particles: [],
    toast: null,
    sweeping: false,
    sweepingId: -1,
    sweepMeter: 0,
    thrower: 0,
    activeStoneId: null,
    camX: 40.4,
    aim: { angle: 0.004, curl: 1, weight: 0.5, charging: false, chargeT: 0 },
    weight: 0.5,
  };

  if (name === 'cover' || name === 'aim') {
    match.end = 3;
    match.ends = 4;
    match.scores = [3, 2];
    match.hammer = 0;
    match.stones = houseStones();
    match.throwsInEnd = name === 'cover' ? 8 : 7;
    match.nextStoneId = 12;
    match.message = 'End 3 · Gold has the hammer';
    if (name === 'cover') {
      const running = stone(8, 0, 39.25, 0.16, { vx: 1.25, vy: 0.03, curl: 1, moving: true, rot: 3.2, releaseX: RINK.deliveryX });
      match.stones.push(running);
      base.phase = 'sliding';
      base.thrower = 0;
      base.activeStoneId = 8;
      base.sweeping = true;
      base.sweepingId = 8;
      base.sweepMeter = 0.72;
      base.weight = 0.52;
      base.trail = brushTrail(35.9, 39.1, 0.05, 0.14, 1);
      base.camX = 39.3;
      base.particles = [
        { x: 39.55, y: 0.2, vx: 0.2, vy: 0.1, life: 0.5, maxLife: 0.6, size: 0.02 },
        { x: 39.42, y: 0.32, vx: -0.1, vy: 0.2, life: 0.4, maxLife: 0.6, size: 0.015 },
        { x: 39.66, y: 0.06, vx: 0.15, vy: -0.15, life: 0.35, maxLife: 0.6, size: 0.018 },
      ];
    } else {
      base.phase = 'aim';
      base.thrower = 0;
      base.aim = { angle: 0.0125, curl: 1, weight: 0.5, charging: false, chargeT: 0 };
      base.weight = 0.5;
      base.camX = 40.4;
    }
    return base;
  }

  if (name === 'takeout') {
    match.end = 3;
    match.scores = [2, 2];
    match.hammer = 0;
    match.throwsInEnd = 8;
    match.nextStoneId = 12;
    match.message = 'End 3 · Gold has the hammer';
    const hitting = stone(8, 0, 40.84, -0.22, { vx: 3.1, vy: -0.05, curl: -1, moving: true, rot: 0.6 });
    // The crimson stone that was just struck: pushed off the button, drifting away.
    const struck = stone(1, 1, 41.16, -0.27, { vx: 0.95, vy: -0.12, moving: true, rot: 1.9 });
    const rest = houseStones().filter((s) => s.id !== 1);
    match.stones = [...rest, struck, hitting];
    base.phase = 'sliding';
    base.thrower = 0;
    base.activeStoneId = 8;
    base.weight = 0.87;
    base.camX = 40.4;
    base.trail = brushTrail(37.0, 40.4, 0.02, -0.14, -1).slice(0, 18);
    base.particles = [
      { x: 40.99, y: -0.24, vx: 0.35, vy: -0.15, life: 0.58, maxLife: 0.6, size: 0.055 },
      { x: 41.04, y: -0.34, vx: 0.2, vy: -0.35, life: 0.52, maxLife: 0.6, size: 0.04 },
      { x: 40.96, y: -0.13, vx: 0.25, vy: 0.3, life: 0.5, maxLife: 0.6, size: 0.045 },
      { x: 41.12, y: -0.2, vx: 0.4, vy: -0.05, life: 0.46, maxLife: 0.6, size: 0.035 },
      { x: 40.9, y: -0.4, vx: -0.1, vy: -0.3, life: 0.4, maxLife: 0.6, size: 0.03 },
      { x: 41.1, y: -0.42, vx: 0.15, vy: -0.25, life: 0.38, maxLife: 0.6, size: 0.028 },
    ];
    return base;
  }

  if (name === 'end') {
    match.end = 3;
    match.scores = [3, 2];
    match.hammer = 1;
    match.throwsInEnd = 10;
    match.nextStoneId = 12;
    match.message = 'End 3 complete';
    match.stones = [
      ...houseStones(),
      stone(8, 0, 42.9, 1.32, { rot: 1.4 }),
      stone(9, 1, 43.0, -1.28, { rot: 0.7 }),
      stone(10, 0, 39.4, 1.55, { rot: 2.9 }),
    ];
    match.lastEnd = {
      end: 3,
      team: 0,
      points: 2,
      hammerNext: 1,
      scores: [3, 2],
      stones: match.stones.map((s) => ({ ...s })),
    };
    match.endHistory = [match.lastEnd];
    base.phase = 'endSummary';
    base.camX = 40.4;
    return base;
  }

  return base;
}
