// STARFORGE — a neon space shooter, handed in by this program.
//
// You fly a starfighter through endless waves of drones, weavers and
// asteroids, chain kills into combos, grab spread shot, rapid fire and shield
// power-ups, and hold out for as many waves as you can on three lives. The
// game itself lives in game/ — plain static files a desktop browser loads
// offline, no libraries, no network — and screenshots/ holds four frames of
// it, staged by the game's own autopilot. This file is only the courier: it
// copies game/ and screenshots/ into /output, then writes /output/dossier.json,
// the summary the judge reads, with buildDossier from vendor/makefun-game.ts.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse
// an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, or a
// path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  // buildDossier returns canonical JSON bytes (a Uint8Array), not a string:
  // decode before parsing, or JSON.parse reads the byte list, not the JSON.
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const parsed = JSON.parse(new TextDecoder().decode(dossier)) as {
    images?: { name: string }[];
    text?: string;
  };
  const totals = parsed.text?.match(/^Totals: .*$/m)?.[0] ?? 'totals n/a';
  const shots = (parsed.images ?? []).map((image) => image.name).join(', ');
  console.log(
    `dossier written: ${join(out, 'dossier.json')} (${lstatSync(join(out, 'dossier.json')).size} bytes)`,
  );
  console.log(`game ${totals}; screenshots: ${shots || 'none'}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list what is actually in the
  // output tree beside its words, so a local run shows the problem at once.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listOutput(out));
  process.exitCode = 1;
}

/** A short inventory of what main.ts copied, for the refusal report above. */
function listOutput(dir: string): string {
  const lines: string[] = [];
  const walk = (path: string, prefix: string): void => {
    let entries: { name: string; isDirectory(): boolean }[] = [];
    try {
      entries = readdirSync(path, { withFileTypes: true }) as never;
    } catch {
      lines.push(`${prefix} (unreadable)`);
      return;
    }
    for (const entry of entries) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) {
        lines.push(`${prefix}${entry.name}/`);
        walk(full, `${prefix}${entry.name}/`);
      } else {
        lines.push(`${prefix}${entry.name} (${lstatSync(full).size} bytes)`);
      }
    }
  };
  walk(join(dir, 'game'), 'game/');
  walk(join(dir, 'screenshots'), 'screenshots/');
  return lines.join('\n');
}
