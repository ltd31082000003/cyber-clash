import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: {
    max: 4,
    max_bytes: 262144,
  },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  const rootDir = fileURLToPath(new URL('.', import.meta.url));
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const sourceGameDir = join(rootDir, 'game');
  const sourceScreenshotsDir = join(rootDir, 'screenshots');

  mkdirSync(outputDir, { recursive: true });

  const destGameDir = join(outputDir, 'game');
  if (existsSync(sourceGameDir)) {
    cpSync(sourceGameDir, destGameDir, { recursive: true, force: true });
  }

  const destScreenshotsDir = join(outputDir, 'screenshots');
  if (existsSync(sourceScreenshotsDir)) {
    cpSync(sourceScreenshotsDir, destScreenshotsDir, { recursive: true, force: true });
  }

  try {
    const dossier = buildDossier(outputDir, CAPS);
    const payload =
      dossier instanceof Uint8Array || typeof dossier === 'string'
        ? dossier
        : JSON.stringify(dossier, null, 2);
    writeFileSync(join(outputDir, 'dossier.json'), payload);
  } catch (err: unknown) {
    if (err instanceof DossierError) {
      console.error(`Dossier generation failed: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
