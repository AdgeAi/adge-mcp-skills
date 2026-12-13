import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { buildSkillPack, repositoryRootFiles } from './build-pack.js';
import { toCopilotArchive } from './copilot-package.js';
import { loadSkillPack } from './load-pack.js';
import { PACK_DIR } from './pack-dir.js';
import { loadToolSnapshot } from './tool-snapshot.js';
import { releaseTagProblem } from './validate-pack.js';

import type { PackFiles } from './build-pack.js';

const OUTPUT_DIR = join(PACK_DIR, 'dist');
const COPILOT_FOLDER = 'copilot/';
const TAG_FLAG = '--tag';

function readTagArgument(args: readonly string[]): string | null {
  const flagIndex = args.indexOf(TAG_FLAG);
  if (flagIndex === -1) return null;
  const tag = args[flagIndex + 1];
  if (!tag) throw new Error(`${TAG_FLAG} needs a tag name`);
  return tag;
}

function writeFiles(baseDir: string, files: PackFiles): void {
  for (const [path, content] of Object.entries(files)) {
    const target = join(baseDir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}

function main(): void {
  const pack = loadSkillPack();
  const tag = readTagArgument(process.argv.slice(2));
  if (tag) {
    const problem = releaseTagProblem(tag, pack.manifest.version);
    if (problem) throw new Error(problem);
  }

  const files = buildSkillPack(pack, loadToolSnapshot().tools);
  rmSync(OUTPUT_DIR, { recursive: true, force: true });
  writeFiles(OUTPUT_DIR, files);
  writeFiles(PACK_DIR, repositoryRootFiles(pack.manifest));
  process.stdout.write(`Adge MCP skill pack ${pack.manifest.version}: ${Object.keys(files).length} files in ${OUTPUT_DIR}\n`);
  writeCopilotArchive(files, pack.manifest.version, pack.manifest.copilot.keyVaultUri);
}

/** Zips the Copilot folder with its files at the archive root, when this version builds it. */
function writeCopilotArchive(files: PackFiles, version: string, keyVaultUri: string | null): void {
  const copilotFiles = Object.fromEntries(
    Object.entries(files)
      .filter(([path]) => path.startsWith(COPILOT_FOLDER))
      .map(([path, content]) => [path.slice(COPILOT_FOLDER.length), content]),
  );
  if (Object.keys(copilotFiles).length === 0) return;

  const archivePath = join(OUTPUT_DIR, `adge-copilot-${version}.zip`);
  writeFileSync(archivePath, toCopilotArchive(copilotFiles));
  process.stdout.write(`Copilot package: ${archivePath}\n`);
  if (!keyVaultUri) process.stdout.write('Warning: pack.json copilot.keyVaultUri is not set. Do not submit this package.\n');
}

main();
