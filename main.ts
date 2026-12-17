import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Deterministic Node.js 22+ (and Node 18+ ESM-compatible) builder for make.fun
 * "Make the best stealth game". Copies ./game and ./screenshots into /output
 * (or ./output locally) and emits dossier.json via vendor/makefun-game.ts when present.
 */
const ROOT = process.cwd();
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || (existsSync('/output') ? '/output' : join(ROOT, 'output'));
const GAME_SRC = join(ROOT, 'game');
const SHOTS_SRC = join(ROOT, 'screenshots');
const GAME_OUT = join(OUT_DIR, 'game');
const SHOTS_OUT = join(OUT_DIR, 'screenshots');

/**
 * @param {string} src
 * @param {string} dest
 */
function copyClean(src, dest) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  copyClean(GAME_SRC, GAME_OUT);
  copyClean(SHOTS_SRC, SHOTS_OUT);

  const vendorPath = resolve(ROOT, 'vendor/makefun-game.ts');
  if (existsSync(vendorPath)) {
    const mod = await import(vendorPath);
    if (typeof mod.buildDossier === 'function') {
      const dossier = await mod.buildDossier({ gameDir: GAME_OUT, screenshotsDir: SHOTS_OUT });
      writeFileSync(join(OUT_DIR, 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n', 'utf8');
    }
  }
}

await main();
