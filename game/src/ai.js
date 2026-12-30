// The house opponent: searches a grid of draws, guards and takeouts by simulating each
// one with the real physics, scores the settled house, and picks the shot it likes best
// with a little human noise. It plans an end, not just a single stone.

import { FORMAT, PHYSICS, RINK } from './config.js';
import { simulateShot, releaseVelocity, stonesInPlay } from './physics.js';
import { distanceToButton, scoreHouse } from './rules.js';
import { gaussian, makeRng } from './rng.js';

// How good is the house for `team` if the end ended now?
export function evaluateHouse(stones, team, hasHammer = false) {
  const house = stones.filter((s) => s.inPlay && distanceToButton(s) <= RINK.houseRadius + RINK.stoneRadius);
  if (house.length === 0) return hasHammer ? 0.35 : -0.15;
  let myBest = Infinity;
  let oppBest = Infinity;
  let myCount = 0;
  let oppCount = 0;
  for (const s of house) {
    const d = distanceToButton(s);
    if (s.team === team) {
      myCount += 1;
      myBest = Math.min(myBest, d);
    } else {
      oppCount += 1;
      oppBest = Math.min(oppBest, d);
    }
  }
  const current = scoreHouse(stones);
  let value = 0;
  if (current.team === team) value += 2.4 * current.points;
  else if (current.team !== null) value -= 2.4 * current.points;
  if (myBest < oppBest) value += 0.9 * (1 - myBest / RINK.houseRadius);
  else value -= 0.9 * (1 - oppBest / RINK.houseRadius);
  value += 0.12 * (myCount - oppCount);
  return value;
}

// Candidate releases across the weight and angle range: light guards, draw weight to
// every part of the house, and heavy takeout weight.
export function candidateShots() {
  const shots = [];
  const speeds = [];
  for (let s = 5.15; s <= 7.05; s += 0.14) speeds.push(Number(s.toFixed(3)));
  const angles = [];
  for (let a = -0.075; a <= 0.0751; a += 0.0075) angles.push(Number(a.toFixed(4)));
  for (const speed of speeds) {
    for (const angle of angles) {
      for (const curl of [1, -1]) shots.push({ speed, angle, curl });
    }
  }
  return shots;
}

const CANDIDATES = candidateShots();

// Run the search: simulate every candidate from the current sheet, score the result.
export function chooseShot(match, team, skill = 0.86, rng = makeRng(match.seed + match.throwsInEnd * 97)) {
  const live = match.stones.filter((s) => s.inPlay);
  const hasHammer = match.hammer === team;
  const scored = [];
  for (const shot of CANDIDATES) {
    const v = releaseVelocity(shot.speed, shot.angle);
    const result = simulateShot(live, {
      id: 9000 + match.throwsInEnd,
      team,
      vx: v.vx,
      vy: v.vy,
      curl: shot.curl,
      releaseY: 0,
    });
    let value = evaluateHouse(result, team, hasHammer);
    // A shot that throws away our own stones is rarely worth it.
    const mineBefore = live.filter((s) => s.team === team).length;
    const mineAfter = result.filter((s) => s.inPlay && s.team === team).length;
    value -= 0.9 * Math.max(0, mineBefore - mineAfter);
    scored.push({ ...shot, value });
  }
  scored.sort((a, b) => b.value - a.value);
  let index = 0;
  if (rng() > skill && scored.length > 2) {
    index = 1 + Math.floor(rng() * 2);
  }
  const pick = scored[index];
  const jitter = gaussian(rng) * 0.0035;
  return {
    speed: pick.speed,
    angle: pick.angle + jitter,
    curl: pick.curl,
    value: pick.value,
    target: targetForShot(pick),
  };
}

// Where a release is headed: follow its un-swept path to the point nearest the tee line.
export function targetForShot(shot) {
  const v = releaseVelocity(shot.speed, shot.angle);
  const probe = {
    id: -1,
    team: 0,
    x: RINK.deliveryX,
    y: 0,
    vx: v.vx,
    vy: v.vy,
    curl: shot.curl,
    rot: 0,
    inPlay: true,
    moving: true,
  };
  let best = { x: RINK.deliveryX, y: 0 };
  const dt = 1 / 60;
  for (let i = 0; i < 900; i += 1) {
    const speed = Math.hypot(probe.vx, probe.vy);
    if (speed <= PHYSICS.stopSpeed) break;
    const dirX = probe.vx / speed;
    const dirY = probe.vy / speed;
    const slow = 1 - Math.min(1, speed / PHYSICS.maxReleaseSpeed);
    const curl = PHYSICS.curlAccel * (1 - PHYSICS.curlSlowBias + PHYSICS.curlSlowBias * slow) * probe.curl;
    probe.vx += -dirY * curl * dt;
    probe.vy += dirX * curl * dt;
    const after = Math.max(0, speed - PHYSICS.friction * dt);
    const scale = after / speed;
    probe.vx *= scale;
    probe.vy *= scale;
    probe.x += probe.vx * dt;
    probe.y += probe.vy * dt;
    if (probe.x > RINK.teeX - 2.5) best = { x: probe.x, y: probe.y };
    if (probe.x > RINK.backX + 1) break;
  }
  return best;
}

export function describeShot(shot) {
  const target = shot.target ?? targetForShot(shot);
  const lateral = target.y;
  const depth = target.x - RINK.teeX;
  let kind = 'draw';
  if (shot.speed > PHYSICS.takeoutSpeed - 0.15) kind = 'takeout';
  else if (shot.speed < PHYSICS.drawSpeed - 0.45) kind = 'guard';
  const side = lateral > 0.25 ? 'right' : lateral < -0.25 ? 'left' : 'centre';
  const spin = shot.curl > 0 ? 'in-turn' : 'out-turn';
  return { kind, side, depth, spin };
}

export function teamName(team) {
  return FORMAT.teams[team].name;
}
