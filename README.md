# best-curling-game-20261228-2125

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/smadavv-airdrop/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/smadavv-airdrop/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Rink & Stone** — a complete overhead curling game that runs in a desktop browser from its own files. Four ends of five stones each, mouse-aimed draws and takeouts, hold-to-charge weight, hold-SHIFT sweeping that keeps the stone straighter and longer, a house AI that searches its shots with the real physics, and the end, hammer and score always on screen. Plain canvas 2D JavaScript modules: no engine, no dependency, no network request.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 (or serve game/ with any static server)
```

Controls: mouse moves the broom line · hold SPACE or the mouse button to set weight, release to throw · A / D picks the curl · hold SHIFT while a stone slides to sweep · ENTER starts and advances · R restarts.

## How it is laid out

- `game/index.html` — the page: one canvas and the game module.
- `game/src/config.js` — rink geometry, format and physics constants.
- `game/src/physics.js` — stone integration, curl, friction, sweeping, collisions, previews.
- `game/src/rules.js` — ends, hammer, stones left, house scoring.
- `game/src/ai.js` — the Crimson house AI: simulates candidate draws, guards and takeouts.
- `game/src/render.js` — the sheet seen from above, house rings, stones, trail, broom, particles.
- `game/src/hud.js` — scoreboard, weight and sweep meters, title, end summary, full time.
- `game/src/scenarios.js` — fixed set-ups behind the screenshots (`?shot=cover|aim|takeout|end`).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play.
- `screenshots/` — four renders of the game itself (cover, aim, takeout, end).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
