import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PACK_DIR } from './pack-dir.js';
import { compatibilitySchema, packManifestSchema } from './pack-schema.js';
import { loadReviewCases } from './review-cases.js';

import type { Compatibility, PackManifest } from './pack-schema.js';
import type { ReviewCases } from './review-cases.js';

const SKILL_FILE_NAME = 'SKILL.md';
/**
 * The Claude plugin, in a folder of its own. The Anthropic directory scans every file it is pointed at and
 * refuses build tooling, so only what the plugin ships may sit here.
 */
export const PLUGIN_DIR = 'plugin';
/** The licence text. The build copies the root one into the plugin. */
export const LICENSE_FILE = 'LICENSE';
/** The Claude plugin icon, relative to the plugin root. `claude plugin validate` looks here first. */
export const PLUGIN_ICON_PATH = '.claude-plugin/icon.png';
/** The plugin's own README, relative to the plugin root. */
export const PLUGIN_README_FILE = 'README.md';
const COPILOT_ASSETS_DIR = join('assets', 'copilot');
const COPILOT_SCREENSHOTS_DIR = join(COPILOT_ASSETS_DIR, 'screenshots');

export interface SkillSource {
  /** Folder under `plugin/skills/`. */
  folder: string;
  /** Raw `SKILL.md` text, shipped to vendors byte for byte. */
  text: string;
}

/** PNG bytes of the two icons Microsoft's package requires. */
export interface CopilotIcons {
  color: Uint8Array;
  outline: Uint8Array;
}

/** A listing screenshot. Partner Center takes these next to the package, not inside it. */
export interface ListingScreenshot {
  file: string;
  bytes: Uint8Array;
}

export interface SkillPackSource {
  manifest: PackManifest;
  compatibility: Compatibility;
  changelog: string;
  skills: SkillSource[];
  copilotIcons: CopilotIcons;
  /** PNG bytes of the Claude plugin icon. */
  pluginIcon: Uint8Array;
  pluginReadme: string;
  licenseText: string;
  copilotScreenshots: ListingScreenshot[];
  reviewCases: ReviewCases;
}

export function loadSkillPack(packDir: string = PACK_DIR): SkillPackSource {
  const readText = (file: string) => readFileSync(join(packDir, file), 'utf8');
  const skillsDir = join(packDir, PLUGIN_DIR, 'skills');
  const skills = readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((folder) => ({ folder, text: readFileSync(join(skillsDir, folder, SKILL_FILE_NAME), 'utf8') }));

  return {
    manifest: packManifestSchema.parse(JSON.parse(readText('pack.json'))),
    compatibility: compatibilitySchema.parse(JSON.parse(readText('compatibility.json'))),
    changelog: readText('CHANGELOG.md'),
    skills,
    copilotIcons: {
      color: readFileSync(join(packDir, COPILOT_ASSETS_DIR, 'Color.png')),
      outline: readFileSync(join(packDir, COPILOT_ASSETS_DIR, 'Outline.png')),
    },
    pluginIcon: readFileSync(join(packDir, PLUGIN_DIR, PLUGIN_ICON_PATH)),
    pluginReadme: readText(join(PLUGIN_DIR, PLUGIN_README_FILE)),
    licenseText: readText(LICENSE_FILE),
    copilotScreenshots: loadScreenshots(join(packDir, COPILOT_SCREENSHOTS_DIR)),
    reviewCases: loadReviewCases(packDir),
  };
}

/** Every file in the screenshots folder, sorted. The folder is optional until the Copilot tenant exists. */
function loadScreenshots(dir: string): ListingScreenshot[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => !file.startsWith('.'))
    .sort()
    .map((file) => ({ file, bytes: readFileSync(join(dir, file)) }));
}
