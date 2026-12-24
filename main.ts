// BotArena entrypoint for the make.fun grader.
//
// Running `node main.ts` stages the playable app into the output
// directory: the static game under game/, the four screenshots under
// screenshots/, and a dossier.json describing the entry, produced by
// the vendored make.fun helper. No network, no dependencies beyond
// Node itself and the vendored module.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.OUTPUT_DIR ?? '/output';

const staged: Array<[string, string]> = [
  ['game', 'game'],
  ['screenshots', 'screenshots'],
];

for (const [from] of staged) {
  if (!existsSync(join(here, from))) {
    throw new Error(`BotArena staging: missing ${from}/ next to main.ts`);
  }
}

mkdirSync(outDir, { recursive: true });
for (const [from, to] of staged) {
  cpSync(join(here, from), join(outDir, to), { recursive: true });
}

const dossier = buildDossier(here, {
  text_max_bytes: 4 * 1024 * 1024,
  screenshots: { max: 8, max_bytes: 4 * 1024 * 1024 },
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`BotArena staged into ${outDir}: game/, screenshots/, dossier.json (${dossier.length} bytes)`);
