// Drawing the sheet from above: ice and pebble, house rings, stones with handles and
// shadows, the brush trail left by sweeping, aim guides and impact sparks. Pure canvas
// 2D, no external art: every pixel is drawn here from the game state.

import { FORMAT, RINK, VIEW } from './config.js';

export function createView() {
  const rinkHeight = VIEW.height - VIEW.hudTop - VIEW.hudBottom;
  const scale = rinkHeight / RINK.width;
  return {
    scale,
    rinkHeight,
    top: VIEW.hudTop,
    halfWidthMeters: VIEW.width / scale / 2,
    camX: VIEW.camMax,
    camMin: VIEW.camMin,
    camMax: VIEW.camMax,
  };
}

export function toScreen(view, x, y) {
  const sx = (x - (view.camX - view.halfWidthMeters)) * view.scale;
  const sy = view.top + (RINK.halfWidth - y) * view.scale;
  return { x: sx, y: sy };
}

export function toWorld(view, sx, sy) {
  return {
    x: view.camX - view.halfWidthMeters + sx / view.scale,
    y: RINK.halfWidth - (sy - view.top) / view.scale,
  };
}

function makeIceTexture() {
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const g = tile.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#e9f4fb');
  grad.addColorStop(0.5, '#dceef8');
  grad.addColorStop(1, '#e6f2fa');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2600; i += 1) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const a = 0.03 + rnd() * 0.06;
    g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(120,160,190,${a})`;
    g.fillRect(x, y, 1 + rnd() * 2, 1);
  }
  for (let i = 0; i < 26; i += 1) {
    const y = rnd() * 256;
    g.strokeStyle = `rgba(255,255,255,${0.05 + rnd() * 0.05})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y + (rnd() - 0.5) * 6);
    g.stroke();
  }
  return tile;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const ice = makeIceTexture();
  return { canvas, ctx, ice, view: createView() };
}

function drawIce(ctx, view, ice) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, view.top, VIEW.width, view.rinkHeight);
  ctx.clip();
  ctx.fillStyle = ctx.createPattern(ice, 'repeat');
  ctx.fillRect(0, view.top, VIEW.width, view.rinkHeight);
  // Soft vignette so the house reads brighter than the edges.
  const vg = ctx.createRadialGradient(VIEW.width * 0.62, view.top + view.rinkHeight / 2, 80, VIEW.width * 0.62, view.top + view.rinkHeight / 2, VIEW.width * 0.75);
  vg.addColorStop(0, 'rgba(255,255,255,0.18)');
  vg.addColorStop(1, 'rgba(20,60,90,0.20)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, view.top, VIEW.width, view.rinkHeight);
  ctx.restore();
}

function drawBoards(ctx, view) {
  const boardPx = 12;
  const grad = ctx.createLinearGradient(0, 0, 0, boardPx);
  grad.addColorStop(0, '#4a2f1c');
  grad.addColorStop(1, '#7a5233');
  ctx.fillStyle = grad;
  ctx.fillRect(0, view.top - boardPx, VIEW.width, boardPx);
  ctx.save();
  ctx.translate(0, view.top + view.rinkHeight + boardPx);
  ctx.scale(1, -1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, boardPx);
  ctx.restore();
  // Rink advertising band on the boards.
  ctx.save();
  ctx.fillStyle = 'rgba(10,22,34,0.85)';
  ctx.fillRect(0, view.top - boardPx, VIEW.width, boardPx);
  ctx.fillStyle = 'rgba(242,176,30,0.9)';
  ctx.font = 'bold 9px "Trebuchet MS", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('R I N K   &   S T O N E   ·   M A K E . F U N   O P E N   B O N S P I E L', 18, view.top - boardPx / 2 + 1);
  ctx.restore();
}

function drawHouse(ctx, view, cx) {
  const c = toScreen(view, cx, 0);
  const r12 = RINK.houseRadius * view.scale;
  const r8 = RINK.eightFoot * view.scale;
  const r4 = RINK.fourFoot * view.scale;
  const rb = RINK.button * view.scale;
  ctx.save();
  ctx.shadowColor = 'rgba(10,40,60,0.25)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r12, 0, Math.PI * 2);
  ctx.fillStyle = '#1b6aa8';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r12, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, r8, 0, Math.PI * 2);
  ctx.fillStyle = '#eef5fa';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c.x, c.y, r4, 0, Math.PI * 2);
  ctx.fillStyle = '#c4262f';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c.x, c.y, rb, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f8fb';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,60,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawLines(ctx, view) {
  const line = (x, color, width) => {
    const p = toScreen(view, x, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(p.x, view.top);
    ctx.lineTo(p.x, view.top + view.rinkHeight);
    ctx.stroke();
  };
  // Centre line runs the length of the sheet.
  const left = toScreen(view, 0, 0);
  const right = toScreen(view, RINK.length, 0);
  ctx.strokeStyle = 'rgba(30,70,100,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();

  // Hog lines, tee lines and back lines.
  line(RINK.farHogX, '#c4262f', 5);
  line(RINK.nearHogX, '#c4262f', 5);
  line(RINK.backX, '#c4262f', 4);
  line(RINK.teeX, '#c4262f', 3);
  line(RINK.nearTeeX, '#c4262f', 3);

  // Hack blocks at the delivery end.
  for (const side of [-1, 1]) {
    const p = toScreen(view, RINK.hackX, side * 0.16);
    ctx.fillStyle = '#2f3d49';
    ctx.fillRect(p.x - 8, p.y - 9, 16, 18);
    ctx.fillStyle = '#8fa1ad';
    ctx.fillRect(p.x - 5, p.y - 6, 10, 12);
  }
}

export function drawSheet(ctx, renderer, view) {
  drawIce(ctx, view, renderer.ice);
  drawHouse(ctx, view, RINK.teeX);
  drawHouse(ctx, view, RINK.nearTeeX);
  drawLines(ctx, view);
  drawBoards(ctx, view);
}

export function drawTrail(ctx, view, trail) {
  if (!trail || trail.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const seg of trail) {
    if (seg.life <= 0) continue;
    const a = Math.min(1, seg.life / seg.maxLife);
    const p0 = toScreen(view, seg.x0, seg.y0);
    const p1 = toScreen(view, seg.x1, seg.y1);
    ctx.strokeStyle = `rgba(196,236,255,${0.16 * a})`;
    ctx.lineWidth = 0.34 * view.scale;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * a})`;
    ctx.lineWidth = 0.07 * view.scale;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStone(ctx, view, stone, opts = {}) {
  const p = toScreen(view, stone.x, stone.y);
  const r = RINK.stoneRadius * view.scale;
  const team = FORMAT.teams[stone.team];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(p.x + r * 0.16, p.y + r * 0.22, r * 1.04, r * 0.96, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12,32,48,0.30)';
  ctx.fill();

  const body = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.42, r * 0.12, p.x, p.y, r * 1.06);
  body.addColorStop(0, '#fbfdfe');
  body.addColorStop(0.42, '#d6dfe6');
  body.addColorStop(0.78, '#a3b0ba');
  body.addColorStop(1, '#6f7d88');
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.strokeStyle = 'rgba(30,48,62,0.8)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.66, 0, Math.PI * 2);
  ctx.fillStyle = team.color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.strokeStyle = team.dark;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = '#f7fafc';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = team.dark;
  ctx.fill();

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(stone.rot || 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1, r * 0.13);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.3);
  ctx.lineTo(0, -r * 0.62);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.88, Math.PI * 1.06, Math.PI * 1.52);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.stroke();

  if (opts.highlight) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.34, 0, Math.PI * 2);
    ctx.strokeStyle = opts.highlight;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  if (opts.sweeping) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(150,230,255,0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

// The broom head that sweeps in front of a moving stone.
export function drawBroom(ctx, view, stone, phase, sweeping) {
  if (!sweeping) return;
  const p = toScreen(view, stone.x + 0.42, stone.y);
  const sway = Math.sin(phase * 22) * 0.16;
  const q = toScreen(view, stone.x + 0.42, stone.y + sway);
  ctx.save();
  ctx.translate(q.x, q.y);
  ctx.rotate(-0.5 + Math.sin(phase * 22) * 0.25);
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-3, -34, 6, 34);
  ctx.fillStyle = '#f0d9a8';
  ctx.fillRect(-16, -6, 32, 14);
  ctx.fillStyle = '#d9c08a';
  for (let i = -14; i <= 14; i += 4) {
    ctx.fillRect(i, 6, 2, 9);
  }
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i += 1) {
    const a = phase * 6 + i;
    const px = p.x + Math.cos(a) * 26;
    const py = p.y + Math.sin(a * 1.3) * 16;
    ctx.fillStyle = 'rgba(210,245,255,0.55)';
    ctx.beginPath();
    ctx.arc(px, py, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawAim(ctx, view, aim) {
  if (!aim) return;
  const { path, target, valid } = aim;
  ctx.save();
  ctx.setLineDash([9, 7]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = valid ? 'rgba(255,255,255,0.85)' : 'rgba(255,120,120,0.85)';
  ctx.beginPath();
  path.forEach((pt, i) => {
    const p = toScreen(view, pt.x, pt.y);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  if (target) {
    const t = toScreen(view, target.x, target.y);
    const r = 0.34 * view.scale;
    ctx.strokeStyle = valid ? 'rgba(255,214,92,0.95)' : 'rgba(255,110,110,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(t.x, t.y, r * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,214,92,0.55)';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(t.x - r * 1.5, t.y);
    ctx.lineTo(t.x - r * 0.7, t.y);
    ctx.moveTo(t.x + r * 0.7, t.y);
    ctx.lineTo(t.x + r * 1.5, t.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawDeliveryMarker(ctx, view, stone) {
  if (!stone || !stone.moving) return;
  const p = toScreen(view, stone.x, stone.y);
  if (p.x >= -20) return;
  ctx.save();
  ctx.fillStyle = FORMAT.teams[stone.team].color;
  ctx.beginPath();
  ctx.moveTo(6, view.top + view.rinkHeight / 2);
  ctx.lineTo(30, view.top + view.rinkHeight / 2 - 12);
  ctx.lineTo(30, view.top + view.rinkHeight / 2 + 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawParticles(ctx, view, particles) {
  if (!particles.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // A soft burst at the contact point makes a hit read clearly even in a still frame.
  let cx = 0;
  let cy = 0;
  let peak = 0;
  for (const p of particles) {
    cx += p.x;
    cy += p.y;
    peak = Math.max(peak, p.life / p.maxLife);
  }
  cx /= particles.length;
  cy /= particles.length;
  const c = toScreen(view, cx, cy);
  const radius = Math.max(12, 0.55 * view.scale * peak);
  const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, radius);
  glow.addColorStop(0, `rgba(240,250,255,${0.92 * peak})`);
  glow.addColorStop(0.35, `rgba(176,226,255,${0.55 * peak})`);
  glow.addColorStop(1, 'rgba(120,190,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
  ctx.fill();
  // Thin shock ring around the contact point.
  ctx.strokeStyle = `rgba(214,240,255,${0.75 * peak})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c.x, c.y, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  for (const p of particles) {
    const s = toScreen(view, p.x, p.y);
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = `rgba(232,246,255,${0.85 * a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(1.5, p.size * view.scale * a), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawStones(ctx, view, stones, opts = {}) {
  const live = stones.filter((s) => s.inPlay);
  const sorted = [...live].sort((a, b) => b.y - a.y);
  for (const s of sorted) {
    drawStone(ctx, view, s, {
      sweeping: opts.sweepingId === s.id,
      highlight: opts.highlightId === s.id ? 'rgba(255,220,120,0.9)' : null,
    });
  }
}
