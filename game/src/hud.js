// Screen furniture: the scoreboard, hammer and end indicator, the weight and sweep
// meters, control hints, and the title, end-summary and full-time panels.

import { FORMAT, VIEW } from './config.js';
import { endLabel, stonesLeftFor } from './rules.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function dotRow(ctx, x, y, count, total, color, align = 'left') {
  const gap = 16;
  const start = align === 'right' ? x - (total - 1) * gap : x;
  for (let i = 0; i < total; i += 1) {
    const cx = start + i * gap;
    ctx.beginPath();
    ctx.arc(cx, y, 5, 0, Math.PI * 2);
    if (i < count) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(150,180,205,0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function hammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.fillRect(-9, -4, 18, 8);
  ctx.fillStyle = '#c9d6e2';
  ctx.fillRect(-2, 4, 4, 12);
  ctx.restore();
}

export function drawTopBar(ctx, state) {
  const { match } = state;
  const h = VIEW.hudTop;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0c1a29');
  grad.addColorStop(1, '#13293d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, h);
  ctx.fillStyle = 'rgba(242,176,30,0.55)';
  ctx.fillRect(0, h - 3, VIEW.width, 3);

  const teams = FORMAT.teams;
  // Left: the player's Gold rink.
  ctx.fillStyle = teams[0].color;
  ctx.fillRect(0, 0, 8, h - 3);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('YOU  ·  GOLD', 26, 26);
  ctx.fillStyle = teams[0].color;
  ctx.font = `bold 48px ${FONT}`;
  ctx.fillText(String(match.scores[0]), 26, 74);
  ctx.fillStyle = '#c7d8e6';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('STONES LEFT', 92, 52);
  dotRow(ctx, 96, 68, stonesLeftFor(match, 0), match.stonesPerEnd, teams[0].color);

  // Right: Crimson, the house AI.
  ctx.fillStyle = teams[1].color;
  ctx.fillRect(VIEW.width - 8, 0, 8, h - 3);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('CRIMSON  ·  HOUSE AI', VIEW.width - 26, 26);
  ctx.fillStyle = teams[1].color;
  ctx.font = `bold 48px ${FONT}`;
  ctx.fillText(String(match.scores[1]), VIEW.width - 26, 74);
  ctx.fillStyle = '#c7d8e6';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('STONES LEFT', VIEW.width - 92, 52);
  dotRow(ctx, VIEW.width - 96, 68, stonesLeftFor(match, 1), match.stonesPerEnd, teams[1].color, 'right');

  // Centre: end, hammer, whose throw.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f8fb';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(endLabel(match), VIEW.width / 2, 30);
  const hammerTeam = teams[match.hammer];
  hammerIcon(ctx, VIEW.width / 2 - 58, 47, hammerTeam.color);
  ctx.fillStyle = '#c7d8e6';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(`HAMMER  ${hammerTeam.short}`, VIEW.width / 2 + 12, 51);

  let turnText = '';
  let turnColor = '#9fb6c8';
  if (state.phase === 'aim') {
    turnText = 'YOUR THROW';
    turnColor = teams[0].glow;
  } else if (state.phase === 'sliding') {
    turnText = state.thrower === 0 ? 'YOUR STONE IN PLAY' : 'CRIMSON STONE IN PLAY';
    turnColor = teams[state.thrower ?? 0].glow;
  } else if (state.phase === 'thinking') {
    turnText = 'CRIMSON IS READING THE HOUSE';
    turnColor = teams[1].glow;
  }
  if (turnText) {
    ctx.fillStyle = turnColor;
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(turnText, VIEW.width / 2, 71);
  }
}

function meter(ctx, x, y, w, h, value, color, label) {
  ctx.fillStyle = 'rgba(140,175,205,0.18)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(h, w * Math.max(0, Math.min(1, value))), h, h / 2);
  ctx.fill();
  ctx.fillStyle = '#eaf3fa';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 11);
}

export function drawBottomBar(ctx, state) {
  const { match } = state;
  const y0 = VIEW.height - VIEW.hudBottom;
  const grad = ctx.createLinearGradient(0, y0, 0, VIEW.height);
  grad.addColorStop(0, '#13293d');
  grad.addColorStop(1, '#0b1826');
  ctx.fillStyle = grad;
  ctx.fillRect(0, y0, VIEW.width, VIEW.hudBottom);
  ctx.fillStyle = 'rgba(120,160,195,0.35)';
  ctx.fillRect(0, y0, VIEW.width, 2);

  // Left: control hints.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#e8f1f8';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('CONTROLS', 24, y0 + 26);
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('Mouse — aim the broom line', 24, y0 + 46);
  ctx.fillText('Hold SPACE or click — weight   ·   A / D — curl', 24, y0 + 63);
  ctx.fillText('Hold SHIFT while sliding — sweep   ·   R — restart', 24, y0 + 80);

  // Centre: weight meter.
  const wx = 520;
  const ww = 300;
  const wy = y0 + 42;
  meter(ctx, wx, wy, ww, 14, state.weight, '#f2b01e', 'WEIGHT');
  // Tick labels sit on two staggered rows so GUARD/DRAW/HIT/TAKEOUT never collide.
  const marks = [
    [0.3, 'GUARD', 0],
    [0.5, 'DRAW', 0],
    [0.9, 'TAKEOUT', 0],
  ];
  ctx.font = `10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const [v, name, row] of marks) {
    const mx = wx + ww * v;
    ctx.fillStyle = 'rgba(190,212,230,0.45)';
    ctx.fillRect(mx - 0.5, wy - 6, 1, 6);
    ctx.fillStyle = row === 0 ? 'rgba(212,228,242,0.88)' : 'rgba(150,176,199,0.8)';
    ctx.fillText(name, mx, wy + 28 + row * 13);
  }
  // Sweep meter.
  const sx = 880;
  const sw = 150;
  meter(ctx, sx, wy, sw, 14, state.sweepMeter ?? 0, '#7fdcff', 'SWEEP');
  ctx.fillStyle = state.sweeping ? '#7fdcff' : '#6c8499';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(state.sweeping ? 'SWEEPING!' : 'not sweeping', sx, wy + 30);

  // Right: current end message.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#c7d8e6';
  ctx.font = `italic 12px ${FONT}`;
  ctx.fillText(match.message || '', VIEW.width - 24, y0 + 46);
  ctx.fillStyle = '#6c8499';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(state.phase === 'aim' ? 'Release when the weight marker is where you want it' : '', VIEW.width - 24, y0 + 66);
}

export function drawToast(ctx, state) {
  if (!state.toast || state.toast.life <= 0) return;
  const a = Math.min(1, state.toast.life / 0.6);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 24px ${FONT}`;
  const text = state.toast.text;
  const w = ctx.measureText(text).width + 56;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.hudTop + 28;
  ctx.fillStyle = 'rgba(8,20,32,0.82)';
  roundRect(ctx, x, y, w, 46, 23);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,30,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f6fbff';
  ctx.fillText(text, VIEW.width / 2, y + 24);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,16,27,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cx = VIEW.width / 2;
  ctx.fillStyle = '#f2b01e';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('M A K E . F U N   O P E N   B O N S P I E L', cx, 180);

  ctx.font = `bold 86px ${FONT}`;
  ctx.fillStyle = '#f6fbff';
  ctx.fillText('RINK & STONE', cx, 262);
  ctx.strokeStyle = 'rgba(242,176,30,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 250, 310);
  ctx.lineTo(cx + 250, 310);
  ctx.stroke();

  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = '#c7d8e6';
  ctx.fillText('Four ends of five stones. Out-draw the house AI, guard the button,', cx, 350);
  ctx.fillText('and sweep your stone past the hog line to steal the hammer.', cx, 378);

  ctx.fillStyle = '#0c1a29';
  roundRect(ctx, cx - 250, 420, 500, 150, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,190,220,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#dceaf5';
  ctx.textAlign = 'left';
  const lines = [
    'Mouse move — aim along the broom line',
    'Hold SPACE or click — set weight, release to throw',
    'A / D — choose curl      Hold SHIFT — sweep',
    'ENTER — start / continue      R — restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx - 215, 452 + i * 30));
  ctx.textAlign = 'center';

  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#f2b01e';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO THROW THE FIRST STONE', cx, 618);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#6c8499';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('Gold throws first. The hammer team delivers last in every end.', cx, 664);
  ctx.restore();
}

export function drawEndSummary(ctx, state) {
  const { match } = state;
  const last = match.lastEnd;
  if (!last) return;
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(6,16,27,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0d1e30';
  roundRect(ctx, cx - 320, cy - 170, 640, 340, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,30,0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`END ${last.end} COMPLETE`, cx, cy - 128);

  let headline = 'BLANK END';
  let sub = `${FORMAT.teams[match.hammer].name} keeps the hammer`;
  if (last.team !== null && last.points > 0) {
    headline = `${FORMAT.teams[last.team].name.toUpperCase()} SCORES ${last.points}`;
    sub = `${FORMAT.teams[last.team].name} gives up the hammer to ${FORMAT.teams[last.hammerNext].name}`;
  }
  ctx.fillStyle = last.team === null ? '#dceaf5' : FORMAT.teams[last.team].color;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(headline, cx, cy - 78);
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `15px ${FONT}`;
  ctx.fillText(sub, cx, cy - 36);

  ctx.fillStyle = '#f6fbff';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`${match.scores[0]}  –  ${match.scores[1]}`, cx, cy + 26);
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`${FORMAT.teams[0].name.toUpperCase()}            ${FORMAT.teams[1].name.toUpperCase()}`, cx, cy + 62);

  ctx.fillStyle = '#f2b01e';
  ctx.font = `bold 18px ${FONT}`;
  const prompt = match.end >= match.ends ? 'PRESS ENTER TO SEE THE RESULT' : 'PRESS ENTER OR CLICK FOR THE NEXT END';
  ctx.fillText(prompt, cx, cy + 128);
  ctx.restore();
}

export function drawFinal(ctx, state) {
  const { match } = state;
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(6,16,27,0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0d1e30';
  roundRect(ctx, cx - 330, cy - 180, 660, 360, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,176,30,0.8)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('FULL TIME  ·  FOUR ENDS PLAYED', cx, cy - 138);

  let title = 'A TIE ON THE BUTTON';
  let color = '#dceaf5';
  if (match.winner !== null) {
    title = `${FORMAT.teams[match.winner].name.toUpperCase()} WINS`;
    color = FORMAT.teams[match.winner].color;
  }
  ctx.fillStyle = color;
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText(title, cx, cy - 78);
  ctx.fillStyle = '#f6fbff';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`${match.scores[0]}  –  ${match.scores[1]}`, cx, cy + 4);
  ctx.fillStyle = '#9fb6c8';
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`${FORMAT.teams[0].name.toUpperCase()}            ${FORMAT.teams[1].name.toUpperCase()}`, cx, cy + 44);

  ctx.fillStyle = '#f2b01e';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', cx, cy + 128);
  ctx.restore();
}
