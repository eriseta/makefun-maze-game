// Lanterndeep — make.fun entry point.
//
// Copies the static game and its screenshots into the output directory and
// writes the competition dossier next to them. The copy is sorted and
// content-only (no timestamps, no absolute paths), so running this twice
// produces byte-identical output.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outputDir, { recursive: true });

for (const folder of ["game", "screenshots"]) {
  cpSync(join(repoRoot, folder), join(outputDir, folder), {
    recursive: true,
    force: true,
  });
}

const dossier = buildDossier(repoRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log("Lanterndeep entry written to " + outputDir);
