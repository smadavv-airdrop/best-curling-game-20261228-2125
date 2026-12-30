// Rink geometry, physics constants and match format for Rink & Stone (curling).
// World units are metres: the sheet runs along +x from the near hack to the far back line,
// with the playing surface centred on y = 0 (width across the sheet).

export const RINK = {
  length: 46.0,
  width: 5.0,
  halfWidth: 2.5,
  hackX: 3.0,
  deliveryX: 7.4,
  nearHogX: 9.6,
  farHogX: 34.6,
  nearTeeX: 5.0,
  teeX: 41.0,
  backX: 43.2,
  houseRadius: 1.83,
  eightFoot: 1.22,
  fourFoot: 0.61,
  button: 0.15,
  stoneRadius: 0.145,
  boardHeight: 0.12,
};

export const PHYSICS = {
  // Ice friction decelerates a stone; sweeping lowers it so the stone carries further.
  friction: 0.55,
  sweepFrictionFactor: 0.88,
  // Curl: a rotating stone drifts sideways, more as it slows, less when swept.
  curlAccel: 0.026,
  curlSlowBias: 0.6,
  sweepCurlFactor: 0.35,
  // Collisions and boards.
  stoneRestitution: 0.93,
  wallRestitution: 0.3,
  stopSpeed: 0.018,
  // Weight range: 0 is a gentle guard, 1 is a heavy takeout.
  minReleaseSpeed: 5.15,
  maxReleaseSpeed: 7.05,
  drawSpeed: 6.1,
  takeoutSpeed: 6.85,
  timeStep: 1 / 120,
  fastForward: 2.6,
  maxSimSeconds: 34,
};

export const FORMAT = {
  ends: 4,
  stonesPerEnd: 5,
  teams: [
    { id: 0, name: 'Gold', short: 'GOLD', color: '#f2b01e', dark: '#8a5d05', glow: '#ffe38a' },
    { id: 1, name: 'Crimson', short: 'CRIMSON', color: '#d62839', dark: '#6d0d17', glow: '#ff9aa5' },
  ],
  playerTeam: 0,
  aiTeam: 1,
};

export const VIEW = {
  width: 1280,
  height: 720,
  hudTop: 86,
  hudBottom: 92,
  // Camera half width in metres; the sheet's 5 m width fills the rink viewport height.
  halfWidthMeters: 5.75,
  camMin: 37.0,
  camMax: 40.4,
};
