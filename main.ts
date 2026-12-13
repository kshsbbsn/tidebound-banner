// Tidebound Banner — hand-in program for make.fun's "Make the best
// turn-based tactics game" bounty (Node 22, standard library only).
//
// The game is the game/ folder beside this file: plain static files a
// desktop browser plays offline (game/index.html and its ES modules, no
// library, no network request). This program copies game/ and
// screenshots/ to /output and writes /output/dossier.json with the kit's
// vendored buildDossier, which is the summary the judge reads.
//
// Run it locally the way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with: node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps, so a local run refuses exactly what the scorer
// would refuse: at most 4 screenshots of 256 KiB, game/ within 993
// entries and 48 MiB, no path over 1000 bytes, dossier text 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Tidebound Banner handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
