// Duskline Grand Prix v3, handed in: the game is this directory's game/
// folder, plain static files a desktop browser loads offline
// (game/index.html and its classic scripts, no library, no network
// request) — three circuits (Duskline Coast, Ember Hollow, Sunspire
// Ring) and a 3-race championship — and this program copies it with
// screenshots/ to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve game/ locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: 3-4 screenshots at most 256 KiB each, game/ at
// most 993 files and 48 MiB, index.html at most 1 MiB, dossier text at
// most 160 KiB. buildDossier refuses anything over them; the grader keeps
// a run's output from you, so a local run is where you read the refusal.
try {
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(
    dossierPath,
    buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    }),
  );
  // The write above either completes or throws, but say how much landed
  // so a local run shows the dossier is real, not just attempted.
  const shotCount = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((f) => !f.startsWith('.')).length
    : 0;
  console.log(`duskline grand prix v3: wrote dossier.json (${statSync(dossierPath).size.toLocaleString('en-US')} bytes, ${shotCount} screenshots) into ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`duskline grand prix v3: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
