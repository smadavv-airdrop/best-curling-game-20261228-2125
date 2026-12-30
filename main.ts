// Rink & Stone — hand-in program (Node 22, standard library only).
//
// The entry is this directory's game/: plain static files a desktop browser loads offline
// (game/index.html and its ES modules, no library, no network request). This program copies
// game/ and screenshots/ beside it into the output directory (/output inside the grader,
// MAKEFUN_OUTPUT_DIR outside it) and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library in vendor/makefun-game.ts.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Hand it in locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });

// game/ is the whole entry; screenshots/ is the contact sheet the judge looks at first.
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: text_max_bytes shapes the dossier's text, the rest refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB, more than 993 entries under
// game/ or 48 MiB of game files, a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal: say which cap or rule it was and exit non-zero so a
  // local run shows what the grader would have refused.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
