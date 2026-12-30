// Curling rules: throw order, hammer, scoring an end, and the match record that ties
// the ends together. A short club game: FORMAT.ends ends of FORMAT.stonesPerEnd stones.

import { FORMAT, RINK } from './config.js';

export function createMatch(seed = 1) {
  return {
    seed,
    end: 1,
    ends: FORMAT.ends,
    stonesPerEnd: FORMAT.stonesPerEnd,
    hammer: FORMAT.aiTeam,
    scores: [0, 0],
    stones: [],
    throwsInEnd: 0,
    nextStoneId: 1,
    endHistory: [],
    lastEnd: null,
    winner: null,
    phase: 'title',
    message: 'End 1 · Crimson has the hammer · Gold throws first',
    shotCount: 0,
  };
}

export function throwsLeftInEnd(match) {
  return match.stonesPerEnd * 2 - match.throwsInEnd;
}

// The team without the hammer throws first and the teams alternate; the hammer team
// delivers the last stone of the end.
export function throwerFor(match) {
  if (match.throwsInEnd >= match.stonesPerEnd * 2) return null;
  const first = 1 - match.hammer;
  return match.throwsInEnd % 2 === 0 ? first : match.hammer;
}

export function stonesThrownBy(match, team) {
  let count = 0;
  for (let i = 0; i < match.throwsInEnd; i += 1) {
    const first = 1 - match.hammer;
    const thrower = i % 2 === 0 ? first : match.hammer;
    if (thrower === team) count += 1;
  }
  return count;
}

export function stonesLeftFor(match, team) {
  return match.stonesPerEnd - stonesThrownBy(match, team);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - RINK.teeX, stone.y);
}

export function stonesInHouse(stones) {
  return stones.filter((s) => s.inPlay && distanceToButton(s) <= RINK.houseRadius + RINK.stoneRadius);
}

// The team with the stone closest to the button scores one point for each of its stones
// that is closer than the opponent's closest stone.
export function scoreHouse(stones) {
  const house = stonesInHouse(stones);
  if (house.length === 0) return { team: null, points: 0, house };
  const sorted = house
    .map((s) => ({ team: s.team, distance: distanceToButton(s) }))
    .sort((a, b) => a.distance - b.distance);
  const team = sorted[0].team;
  let points = 0;
  for (const s of sorted) {
    if (s.team !== team) break;
    points += 1;
  }
  return { team, points, house };
}

export function completeEnd(match) {
  const result = scoreHouse(match.stones);
  const scored = result.team;
  const points = result.points;
  if (scored !== null && points > 0) match.scores[scored] += points;
  // Hammer passes to the team that did not score; a blank end keeps it where it was.
  if (scored !== null && points > 0) match.hammer = 1 - scored;
  match.lastEnd = {
    end: match.end,
    team: scored,
    points,
    hammerNext: match.hammer,
    scores: [...match.scores],
    stones: match.stones.filter((s) => s.inPlay).map((s) => ({ ...s })),
  };
  match.endHistory.push(match.lastEnd);
  match.phase = 'endSummary';
  if (match.end >= match.ends) {
    match.winner = match.scores[0] === match.scores[1] ? null : match.scores[0] > match.scores[1] ? 0 : 1;
  }
  return match.lastEnd;
}

export function startNextEnd(match) {
  match.end += 1;
  match.stones = [];
  match.throwsInEnd = 0;
  match.lastEnd = null;
  match.phase = 'aim';
  const hammerTeam = FORMAT.teams[match.hammer].name;
  match.message = `End ${match.end} · ${hammerTeam} has the hammer`;
  return match;
}

export function endLabel(match) {
  return `END ${match.end} OF ${match.ends}`;
}

export function describeScore(match) {
  return `${FORMAT.teams[0].name} ${match.scores[0]} – ${match.scores[1]} ${FORMAT.teams[1].name}`;
}
