// Rink & Stone: game loop, input and phase machine.
// Phases: title -> aim (Gold) / thinking (Crimson AI) -> sliding -> ... -> endSummary
// -> next end -> final. The player aims with the mouse, holds SPACE or the mouse button
// to add weight, releases to throw, and holds SHIFT to sweep the stone down the sheet.

import { FORMAT, PHYSICS, RINK, VIEW } from './config.js';
import {
  createRenderer,
  drawSheet,
  drawStones,
  drawTrail,
  drawAim,
  drawBroom,
  drawParticles,
  drawDeliveryMarker,
  toWorld,
} from './render.js';
import {
  createMatch,
  throwerFor,
  throwsLeftInEnd,
  completeEnd,
  startNextEnd,
  scoreHouse,
  distanceToButton,
} from './rules.js';
import { makeStone, releaseVelocity, stepWorld, anyMoving, previewPath, settledOutside } from './physics.js';
import { chooseShot } from './ai.js';
import { makeRng, gaussian } from './rng.js';
import { drawTopBar, drawBottomBar, drawToast, drawTitle, drawEndSummary, drawFinal } from './hud.js';
import { buildScenario } from './scenarios.js';

const canvas = document.getElementById('rink');
const renderer = createRenderer(canvas);
const ctx = renderer.ctx;
const view = renderer.view;

const params = new URLSearchParams(window.location.search);
const scenarioName = params.get('shot');
const seed = Number(params.get('seed') || 1);

const DRAW_WEIGHT = 0.5;
const WEIGHT_MIN = 0.25;
const WEIGHT_MAX = 1.0;
const CHARGE_PERIOD = 2.6; // seconds for one light -> heavy -> light sweep of the marker

function freshGame(seedValue, scenario) {
  if (scenario) {
    const snap = buildScenario(scenario, seedValue);
    return {
      ...snap,
      seed: seedValue,
      frozen: true,
      mouse: { x: VIEW.width * 0.6, y: VIEW.height * 0.5 },
      aiDelay: 0,
      sweepHeld: false,
      trailLast: null,
    };
  }
  return {
    seed: seedValue,
    match: createMatch(seedValue),
    phase: 'title',
    time: 0,
    aim: { angle: 0, curl: 1, weight: DRAW_WEIGHT, charging: false, chargeT: 0, chargeFrom: DRAW_WEIGHT },
    weight: DRAW_WEIGHT,
    thrower: FORMAT.playerTeam,
    activeStoneId: null,
    sweepingId: -1,
    sweeping: false,
    sweepHeld: false,
    sweepMeter: 0,
    trail: [],
    trailLast: null,
    particles: [],
    toast: null,
    camX: VIEW.camMax,
    mouse: { x: VIEW.width * 0.5, y: VIEW.height * 0.5 },
    aiDelay: 0,
    frozen: false,
  };
}

let game = freshGame(seed, scenarioName);

function toast(text, life = 2.0) {
  game.toast = { text, life };
}

function startMatch() {
  game.match = createMatch(game.seed);
  game.phase = 'aim';
  game.thrower = throwerFor(game.match);
  game.aim = { angle: 0, curl: 1, weight: DRAW_WEIGHT, charging: false, chargeT: 0, chargeFrom: DRAW_WEIGHT };
  game.weight = DRAW_WEIGHT;
  game.activeStoneId = null;
  game.trail = [];
  game.trailLast = null;
  game.particles = [];
  game.sweepMeter = 0;
  game.sweepHeld = false;
  toast('END 1 · GOLD TO THROW', 2.2);
}

function nextThrow() {
  const team = throwerFor(game.match);
  game.thrower = team;
  game.aim.charging = false;
  game.aim.chargeT = 0;
  game.aim.weight = DRAW_WEIGHT;
  game.weight = DRAW_WEIGHT;
  if (team === FORMAT.playerTeam) {
    game.phase = 'aim';
  } else {
    game.phase = 'thinking';
    game.aiDelay = 1.0;
  }
}

function launchStone(team, angle, curl, speed) {
  const id = game.match.nextStoneId;
  game.match.nextStoneId += 1;
  const stone = makeStone(id, team, RINK.deliveryX, 0);
  const v = releaseVelocity(speed, angle);
  stone.vx = v.vx;
  stone.vy = v.vy;
  stone.curl = curl;
  stone.moving = true;
  game.match.stones.push(stone);
  game.match.throwsInEnd += 1;
  game.match.shotCount += 1;
  game.thrower = team;
  game.activeStoneId = id;
  game.sweepingId = -1;
  game.phase = 'sliding';
  game.sweeping = false;
  game.sweepHeld = false;
  game.sweepMeter = 0;
  game.trail = [];
  game.trailLast = null;
  game.toast = null;
  game.aim.charging = false;
  game.aim.chargeT = 0;
  const name = FORMAT.teams[team].name;
  game.match.message = `${name} stone in play`;
}

function releaseThrow() {
  if (!game.aim.charging) return;
  game.aim.charging = false;
  const speed = PHYSICS.minReleaseSpeed + (PHYSICS.maxReleaseSpeed - PHYSICS.minReleaseSpeed) * game.aim.weight;
  launchStone(FORMAT.playerTeam, game.aim.angle, game.aim.curl, speed);
}

function startCharge() {
  game.aim.charging = true;
  game.aim.chargeT = 0;
  game.aim.chargeFrom = game.aim.weight;
}

function describeHouse(house) {
  if (house.team === null) return 'House empty · guards only';
  const counts = [0, 0];
  house.house.forEach((s) => {
    counts[s.team] += 1;
  });
  const name = FORMAT.teams[house.team].name;
  const closest = Math.min(...house.house.filter((s) => s.team === house.team).map(distanceToButton));
  const cm = closest.toFixed(2);
  return `${name} lying ${house.points} · closest ${cm} m · ${counts[0]} gold / ${counts[1]} crimson in the house`;
}

function finishThrow() {
  const stones = game.match.stones;
  let hogged = 0;
  for (const s of stones) {
    if (s.inPlay && settledOutside(s)) {
      s.inPlay = false;
      hogged += 1;
    }
  }
  game.match.stones = stones.filter((s) => s.inPlay);
  game.activeStoneId = null;
  game.sweeping = false;
  game.sweepingId = -1;
  game.sweepMeter = 0;
  if (hogged > 0) toast('HOGGED · STONE REMOVED', 2.0);

  const house = scoreHouse(game.match.stones);
  game.match.message = describeHouse(house);

  if (throwsLeftInEnd(game.match) === 0) {
    const last = completeEnd(game.match);
    game.phase = 'endSummary';
    if (last.points > 0) toast(`${FORMAT.teams[last.team].name.toUpperCase()} SCORES ${last.points}`, 1.6);
    else toast('BLANK END', 1.6);
  } else {
    nextThrow();
  }
}

function spawnHit(hit) {
  const count = Math.min(14, 4 + Math.floor(hit.power * 2.2));
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.4 + Math.random() * hit.power * 0.55;
    game.particles.push({
      x: hit.x,
      y: hit.y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.35 + Math.random() * 0.3,
      maxLife: 0.65,
      size: 0.035 + Math.random() * 0.05,
    });
  }
}

function spawnSweepCrystals(stone) {
  for (let i = 0; i < 2; i += 1) {
    game.particles.push({
      x: stone.x + 0.25 + Math.random() * 0.25,
      y: stone.y + (Math.random() - 0.5) * 0.3,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      life: 0.25 + Math.random() * 0.2,
      maxLife: 0.45,
      size: 0.025 + Math.random() * 0.03,
    });
  }
}

function addTrail(stone) {
  const last = game.trailLast;
  if (!last) {
    game.trailLast = { x: stone.x, y: stone.y };
    return;
  }
  if (Math.hypot(stone.x - last.x, stone.y - last.y) < 0.1) return;
  game.trail.push({ x0: last.x, y0: last.y, x1: stone.x, y1: stone.y, life: 1.5, maxLife: 1.6 });
  if (game.trail.length > 180) game.trail.shift();
  game.trailLast = { x: stone.x, y: stone.y };
}

function updateAimFromMouse() {
  const w = toWorld(view, game.mouse.x, game.mouse.y);
  const tx = Math.max(RINK.farHogX - 2.5, Math.min(RINK.teeX + 1.2, w.x));
  const ty = Math.max(-2.2, Math.min(2.2, w.y));
  const angle = Math.atan2(ty, tx - RINK.deliveryX);
  game.aim.angle = Math.max(-0.13, Math.min(0.13, angle));
}

function computeAim() {
  const speed = PHYSICS.minReleaseSpeed + (PHYSICS.maxReleaseSpeed - PHYSICS.minReleaseSpeed) * game.aim.weight;
  const path = previewPath({ x: RINK.deliveryX, y: 0 }, speed, game.aim.angle, game.aim.curl, false, 560);
  const target = path[path.length - 1];
  const valid = target.x + RINK.stoneRadius > RINK.farHogX;
  return { path, target, valid };
}

function aiThrow() {
  const rng = makeRng(game.seed * 7919 + game.match.end * 977 + game.match.throwsInEnd * 131 + 17);
  const shot = chooseShot(game.match, FORMAT.aiTeam, 0.87, rng);
  const speedJitter = gaussian(rng) * 0.025;
  const speed = Math.max(PHYSICS.minReleaseSpeed, Math.min(PHYSICS.maxReleaseSpeed, shot.speed + speedJitter));
  launchStone(FORMAT.aiTeam, shot.angle, shot.curl, speed);
}

function updateSliding(dt) {
  const stone = game.match.stones.find((s) => s.id === game.activeStoneId);
  if (!stone || !stone.inPlay) {
    finishThrow();
    return;
  }
  const scale = stone.x < 32.5 ? PHYSICS.fastForward : 1;
  let remaining = dt * scale;
  const step = PHYSICS.timeStep;
  let guard = 0;
  while (remaining > 0 && guard < 600) {
    const h = Math.min(step, remaining);
    remaining -= h;
    guard += 1;
    const canSweep = game.sweepHeld && stone.moving && stone.inPlay;
    game.sweeping = canSweep;
    game.sweepingId = canSweep ? stone.id : -1;
    const hits = stepWorld(game.match.stones, h, canSweep ? stone.id : -1);
    for (const hit of hits) spawnHit(hit);
    if (canSweep) {
      addTrail(stone);
      spawnSweepCrystals(stone);
      game.sweepMeter = Math.min(1, game.sweepMeter + h * 1.6);
    } else {
      game.sweepMeter = Math.max(0, game.sweepMeter - h * 1.2);
    }
    if (!anyMoving(game.match.stones)) break;
  }
  if (!stone.inPlay || !anyMoving(game.match.stones)) {
    finishThrow();
  }
}

function update(dt) {
  game.time += dt;
  if (game.frozen) return;

  if (game.toast) {
    game.toast.life -= dt;
    if (game.toast.life <= 0) game.toast = null;
  }
  for (const seg of game.trail) seg.life -= dt;
  game.trail = game.trail.filter((s) => s.life > 0);
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.97;
    p.vy *= 0.97;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  if (game.phase === 'aim') {
    updateAimFromMouse();
    if (game.aim.charging) {
      game.aim.chargeT += dt;
      // The weight marker sweeps light -> heavy -> light; let go where you want it.
      const cycle = (game.aim.chargeT % CHARGE_PERIOD) / CHARGE_PERIOD;
      const tri = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
      game.aim.weight = WEIGHT_MIN + (WEIGHT_MAX - WEIGHT_MIN) * tri;
    }
    game.weight = game.aim.weight;
  } else if (game.phase === 'thinking') {
    game.aiDelay -= dt;
    if (game.aiDelay <= 0) aiThrow();
  } else if (game.phase === 'sliding') {
    updateSliding(dt);
  }

  let target = VIEW.camMax;
  if (game.phase === 'sliding') {
    const s = game.match.stones.find((x) => x.id === game.activeStoneId);
    if (s) target = Math.max(VIEW.camMin, Math.min(VIEW.camMax, s.x + 2.6));
  }
  view.camX += (target - view.camX) * Math.min(1, dt * 5);
}

function drawAimBadges() {
  if (game.phase === 'aim') {
    const label = `CURL  ${game.aim.curl > 0 ? 'IN-TURN ▶ (D)' : '◀ OUT-TURN (A)'}    WEIGHT ${Math.round(game.aim.weight * 100)}`;
    ctx.save();
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(label).width + 28;
    ctx.fillStyle = 'rgba(8,20,32,0.78)';
    ctx.fillRect(16, view.top + 14, w, 30);
    ctx.fillStyle = '#f2b01e';
    ctx.fillRect(16, view.top + 14, 4, 30);
    ctx.fillStyle = '#e8f1f8';
    ctx.fillText(label, 30, view.top + 30);
    ctx.restore();
  }
  if (game.phase === 'sliding' && game.thrower === FORMAT.playerTeam) {
    const pulse = 0.62 + 0.38 * Math.sin(game.time * 8);
    const label = game.sweepHeld ? 'SWEEPING · HOLD IT' : 'HOLD SHIFT TO SWEEP';
    ctx.save();
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(label).width + 32;
    ctx.fillStyle = 'rgba(8,20,32,0.86)';
    ctx.fillRect(VIEW.width / 2 - w / 2, view.top + 14, w, 32);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = game.sweepHeld ? '#7fdcff' : 'rgba(170,200,225,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW.width / 2 - w / 2, view.top + 14, w, 32);
    ctx.fillStyle = game.sweepHeld ? '#bff0ff' : '#f2f8fc';
    ctx.fillText(label, VIEW.width / 2, view.top + 30);
    ctx.restore();
  }
}

function render() {
  ctx.fillStyle = '#08131f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (game.frozen) view.camX = game.camX;

  drawSheet(ctx, renderer, view);
  drawTrail(ctx, view, game.trail);
  drawParticles(ctx, view, game.particles);
  if (game.phase === 'aim') drawAim(ctx, view, computeAim());
  drawStones(ctx, view, game.match.stones, {
    sweepingId: game.sweeping ? game.sweepingId : -1,
    highlightId: game.phase === 'thinking' ? -1 : -1,
  });
  if (game.phase === 'sliding') {
    const s = game.match.stones.find((x) => x.id === game.activeStoneId);
    if (s && s.moving) {
      drawDeliveryMarker(ctx, view, s);
      drawBroom(ctx, view, s, game.time, game.sweeping);
    }
  }
  drawAimBadges();
  drawTopBar(ctx, game);
  drawBottomBar(ctx, game);
  drawToast(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'endSummary') drawEndSummary(ctx, game);
  if (game.phase === 'final') drawFinal(ctx, game);
}

function advance() {
  if (game.phase === 'endSummary') {
    if (game.match.end >= game.match.ends) {
      game.phase = 'final';
    } else {
      startNextEnd(game.match);
      nextThrow();
      toast(`END ${game.match.end} · ${FORMAT.teams[game.match.hammer].name.toUpperCase()} HAS THE HAMMER`, 2.2);
    }
  } else if (game.phase === 'final') {
    startMatch();
  }
}

function restart() {
  game = freshGame(game.seed, null);
  startMatch();
}

// ---- input -------------------------------------------------------------------------

function pointerToCanvas(e) {
  const rect = canvas.getBoundingClientRect();
  game.mouse.x = ((e.clientX - rect.left) / rect.width) * VIEW.width;
  game.mouse.y = ((e.clientY - rect.top) / rect.height) * VIEW.height;
}

canvas.addEventListener('pointermove', (e) => {
  pointerToCanvas(e);
});

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pointerToCanvas(e);
  if (game.frozen) return;
  if (game.phase === 'title') {
    startMatch();
  } else if (game.phase === 'aim') {
    startCharge();
  } else if (game.phase === 'sliding') {
    game.sweepHeld = true;
  } else if (game.phase === 'endSummary' || game.phase === 'final') {
    advance();
  }
});

window.addEventListener('pointerup', () => {
  if (game.aim.charging) releaseThrow();
  game.sweepHeld = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (game.frozen) {
    if (e.code === 'KeyR') window.location.href = window.location.pathname;
    return;
  }
  switch (e.code) {
    case 'Space':
      if (e.repeat) break;
      if (game.phase === 'title') startMatch();
      else if (game.phase === 'aim') startCharge();
      else if (game.phase === 'sliding') game.sweepHeld = true;
      else if (game.phase === 'endSummary' || game.phase === 'final') advance();
      break;
    case 'ShiftLeft':
    case 'ShiftRight':
      game.sweepHeld = true;
      break;
    case 'KeyA':
      game.aim.curl = -1;
      break;
    case 'KeyD':
      game.aim.curl = 1;
      break;
    case 'KeyW':
    case 'ArrowUp':
      if (game.phase === 'aim' && !game.aim.charging) game.aim.weight = Math.min(1, game.aim.weight + 0.005);
      break;
    case 'KeyS':
    case 'ArrowDown':
      if (game.phase === 'aim' && !game.aim.charging) game.aim.weight = Math.max(0, game.aim.weight - 0.005);
      break;
    case 'Enter':
      if (e.repeat) break;
      if (game.phase === 'title') startMatch();
      else if (game.phase === 'endSummary' || game.phase === 'final') advance();
      else if (game.phase === 'aim') {
        const speed = PHYSICS.minReleaseSpeed + (PHYSICS.maxReleaseSpeed - PHYSICS.minReleaseSpeed) * game.aim.weight;
        launchStone(FORMAT.playerTeam, game.aim.angle, game.aim.curl, speed);
      }
      break;
    case 'KeyR':
      restart();
      break;
    default:
      break;
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    if (game.aim.charging) releaseThrow();
    game.sweepHeld = false;
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') game.sweepHeld = false;
});

// ---- loop --------------------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small hook for the harness / screenshots: inspect or drive the game from the console.
window.rinkAndStone = {
  get game() {
    return game;
  },
  start: startMatch,
  restart,
  computeAim,
};
