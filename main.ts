// Entry point for NARA'S STARLIGHT SALVAGE (Node 22, standard library only).
// The game is plain static files under game/ (index.html + ES modules, no
// library, no network request), and this script stages it for the grader:
// it copies game/ and screenshots/ next to this file into the output
// directory, then asks the vendored make.fun library to summarise the
// staged tree into dossier.json — the file the judge reads.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader's container MAKEFUN_OUTPUT_DIR stands in for /output.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageFolder(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outDir, name);
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  } else {
    mkdirSync(to, { recursive: true });
  }
}

mkdirSync(outDir, { recursive: true });
stageFolder('game');
stageFolder('screenshots');

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes).
const dossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const dossier = buildDossier(outDir, dossierCaps);
writeFileSync(join(outDir, 'dossier.json'), dossier);
const digest = createHash('sha256').update(dossier).digest('hex');
console.log(`dossier.json: ${dossier.length} bytes, sha256 ${digest}`);
