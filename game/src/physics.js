// Stone motion on the sheet: ice friction, sideways curl, sweeping, boards and
// stone-on-stone collisions. Everything here is pure maths over plain stone records,
// so the same code drives the live game, the aim preview and the AI's shot search.

import { PHYSICS, RINK } from './config.js';

export function makeStone(id, team, x = 0, y = 0) {
  return {
    id,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    curl: 1,
    rot: 0,
    inPlay: true,
    moving: false,
    swept: false,
    releaseX: x,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function releaseVelocity(speed, angle) {
  return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
}

// One integration step for a single stone (no collisions).
export function integrateStone(stone, dt, sweeping) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed <= PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    stone.moving = false;
    return;
  }
  const dirX = stone.vx / speed;
  const dirY = stone.vy / speed;
  // Sideways drift from rotation: strongest as the stone slows, damped by sweeping.
  const slow = 1 - Math.min(1, speed / PHYSICS.maxReleaseSpeed);
  const curl = PHYSICS.curlAccel * (1 - PHYSICS.curlSlowBias + PHYSICS.curlSlowBias * slow);
  const lateral = curl * stone.curl * (sweeping ? PHYSICS.sweepCurlFactor : 1);
  stone.vx += -dirY * lateral * dt;
  stone.vy += dirX * lateral * dt;

  const friction = PHYSICS.friction * (sweeping ? PHYSICS.sweepFrictionFactor : 1);
  const after = Math.max(0, speed - friction * dt);
  const scale = after / speed;
  stone.vx *= scale;
  stone.vy *= scale;

  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.rot += (stone.curl * Math.max(after, 0.4) * dt) / RINK.stoneRadius;
  stone.swept = !!sweeping;
  stone.moving = Math.hypot(stone.vx, stone.vy) > PHYSICS.stopSpeed;
}

function resolveBoards(stone) {
  const limit = RINK.halfWidth - RINK.stoneRadius;
  if (stone.y > limit) {
    stone.y = limit;
    if (stone.vy > 0) stone.vy = -stone.vy * PHYSICS.wallRestitution;
  } else if (stone.y < -limit) {
    stone.y = -limit;
    if (stone.vy < 0) stone.vy = -stone.vy * PHYSICS.wallRestitution;
  }
}

// Two stones touch: separate them and exchange momentum along the contact normal.
function resolveStonePair(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = RINK.stoneRadius * 2;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq === 0) return false;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;
  a.x -= nx * overlap * 0.5;
  a.y -= ny * overlap * 0.5;
  b.x += nx * overlap * 0.5;
  b.y += ny * overlap * 0.5;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel > 0) return true;
  const impulse = (-(1 + PHYSICS.stoneRestitution) * rel) / 2;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
  if (Math.hypot(a.vx, a.vy) > PHYSICS.stopSpeed) a.moving = true;
  if (Math.hypot(b.vx, b.vy) > PHYSICS.stopSpeed) b.moving = true;
  return true;
}

function isOutOfPlay(stone) {
  if (stone.x - RINK.stoneRadius > RINK.backX) return true;
  if (stone.x + RINK.stoneRadius < 0) return true;
  return false;
}

// A stone that stops short of the far hog line has been hogged and is removed.
export function settledOutside(stone) {
  return stone.x + RINK.stoneRadius < RINK.farHogX;
}

export function stonesInPlay(stones) {
  return stones.filter((s) => s.inPlay);
}

export function anyMoving(stones) {
  return stones.some((s) => s.inPlay && s.moving);
}

// Advance the whole sheet by dt. Returns the list of collisions that happened this step.
export function stepWorld(stones, dt, sweepingId = -1) {
  const hits = [];
  for (const s of stones) {
    if (!s.inPlay) continue;
    if (s.moving) {
      integrateStone(s, dt, s.id === sweepingId);
      resolveBoards(s);
      if (isOutOfPlay(s)) {
        s.inPlay = false;
        s.moving = false;
        s.vx = 0;
        s.vy = 0;
      }
    }
  }
  const live = stones.filter((s) => s.inPlay);
  for (let i = 0; i < live.length; i += 1) {
    for (let j = i + 1; j < live.length; j += 1) {
      const a = live[i];
      const b = live[j];
      if (!a.moving && !b.moving) continue;
      const before = Math.hypot(a.vx - b.vx, a.vy - b.vy);
      if (resolveStonePair(a, b)) {
        hits.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: before });
      }
    }
  }
  return hits;
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

// Aim preview: the path a single stone takes with this release, ignoring other stones.
export function previewPath(from, speed, angle, curl, sweeping = false, steps = 560) {
  const v = releaseVelocity(speed, angle);
  const probe = {
    ...makeStone(-1, 0, from.x, from.y),
    vx: v.vx,
    vy: v.vy,
    curl,
    moving: true,
  };
  const path = [{ x: probe.x, y: probe.y }];
  const dt = 1 / 40;
  for (let i = 0; i < steps; i += 1) {
    integrateStone(probe, dt, sweeping);
    if (probe.x > RINK.backX + 1 || Math.abs(probe.y) > RINK.halfWidth) break;
    if (i % 2 === 0) path.push({ x: probe.x, y: probe.y });
    if (!probe.moving) break;
  }
  return path;
}

// Run one stone to rest with no sweeping and no player input. Used by the AI's
// shot search: returns the settled stones (the thrown stone included).
export function simulateShot(stones, shot, dt = 1 / 60) {
  const sim = cloneStones(stones);
  const stone = makeStone(shot.id ?? 1000, shot.team, RINK.deliveryX, shot.releaseY ?? 0);
  stone.vx = shot.vx;
  stone.vy = shot.vy;
  stone.curl = shot.curl;
  stone.moving = true;
  stone.releaseX = RINK.deliveryX;
  sim.push(stone);
  let t = 0;
  while (t < PHYSICS.maxSimSeconds) {
    stepWorld(sim, dt, -1);
    t += dt;
    if (!anyMoving(sim)) break;
  }
  for (const s of sim) {
    if (s.inPlay && s.moving) s.moving = false;
  }
  return sim;
}
