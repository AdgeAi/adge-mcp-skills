import { pngDimensions } from './copilot-package.js';
import { PLUGIN_ICON_PATH } from './load-pack.js';
import { SEMVER_PATTERN, skillFrontmatterSchema } from './pack-schema.js';
import { parseSkillFile } from './skill-file.js';

import type { SkillPackSource, SkillSource } from './load-pack.js';
import type { ListedTool } from './tool-snapshot.js';

const NEXUS_TOOL_REFERENCE = /\bnexus_[a-z0-9_]+\b/g;
const CHANGELOG_ENTRY_HEADING = /^## (\S+)/m;
// Anthropic's plugin directory limits. The icon becomes the listing icon the first time the plugin is
// saved in the portal and cannot be changed there afterwards.
const PLUGIN_ICON_MIN_PX = 512;
const PLUGIN_ICON_MAX_PX = 2048;
const PLUGIN_ICON_MAX_BYTES = 2 * 1024 * 1024;
export const RELEASE_TAG_PREFIX = 'mcp-pack-v';

function escapeForRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mentionsTool(body: string, toolName: string): boolean {
  return new RegExp(`\\b${escapeForRegExp(toolName)}\\b`).test(body);
}

/** Problems in one skill: frontmatter, folder name, and every tool it names. */
export function validateSkill(
  skill: SkillSource,
  registeredToolNames: readonly string[],
  excludedToolNames: readonly string[],
): string[] {
  let parsed;
  try {
    parsed = parseSkillFile(skill.text);
  } catch (error) {
    return [`${skill.folder}: ${error instanceof Error ? error.message : String(error)}`];
  }

  const problems: string[] = [];
  const frontmatter = skillFrontmatterSchema.safeParse(parsed.frontmatter);
  if (!frontmatter.success) {
    for (const issue of frontmatter.error.issues) {
      problems.push(`${skill.folder}: frontmatter ${issue.path.join('.') || '(root)'}: ${issue.message}`);
    }
  } else if (frontmatter.data.name !== skill.folder) {
    problems.push(`${skill.folder}: frontmatter name "${frontmatter.data.name}" must equal the folder name`);
  }

  if (parsed.body.trim() === '') problems.push(`${skill.folder}: SKILL.md has no body`);

  const registered = new Set(registeredToolNames);
  for (const reference of new Set(parsed.body.match(NEXUS_TOOL_REFERENCE) ?? [])) {
    if (!registered.has(reference)) problems.push(`${skill.folder}: names "${reference}", which the server does not register`);
  }
  for (const excluded of excludedToolNames) {
    if (mentionsTool(parsed.body, excluded)) problems.push(`${skill.folder}: names "${excluded}", which the pack excludes`);
  }
  return problems;
}

/** Directory review reads these hints, so a tool that leaves one out is treated as the worst case. */
export function validateToolMetadata(tools: readonly ListedTool[]): string[] {
  const problems: string[] = [];
  for (const tool of tools) {
    if (tool.title.trim() === '') problems.push(`${tool.name}: no title`);
    if (typeof tool.annotations?.readOnlyHint !== 'boolean') {
      problems.push(`${tool.name}: no readOnlyHint`);
      continue;
    }
    if (!tool.annotations.readOnlyHint && typeof tool.annotations.destructiveHint !== 'boolean') {
      problems.push(`${tool.name}: writes but has no destructiveHint`);
    }
    if (typeof tool.annotations.openWorldHint !== 'boolean') problems.push(`${tool.name}: no openWorldHint`);
  }
  return problems;
}

/** Version of the newest changelog entry, or null when the file has no `## <version>` heading. */
export function topChangelogVersion(changelog: string): string | null {
  return CHANGELOG_ENTRY_HEADING.exec(changelog)?.[1] ?? null;
}

/** Null when `tag` releases `packVersion`, otherwise why it does not. */
export function releaseTagProblem(tag: string, packVersion: string): string | null {
  if (!tag.startsWith(RELEASE_TAG_PREFIX)) return `tag "${tag}" must start with ${RELEASE_TAG_PREFIX}`;
  const tagVersion = tag.slice(RELEASE_TAG_PREFIX.length);
  if (!SEMVER_PATTERN.test(tagVersion)) return `tag "${tag}" must end in MAJOR.MINOR.PATCH`;
  if (tagVersion !== packVersion) return `tag "${tag}" does not match pack.json version ${packVersion}`;
  return null;
}

/** Every problem that must block a build of this pack against these registered tools. */
export function validateSkillPack(pack: SkillPackSource, tools: readonly ListedTool[]): string[] {
  const { manifest, compatibility, changelog, skills } = pack;
  const toolNames = tools.map((tool) => tool.name);
  const problems: string[] = [];

  if (skills.length === 0) problems.push('pack has no skill');
  for (const excluded of manifest.excludedTools) {
    if (!toolNames.includes(excluded)) problems.push(`pack.json excludes "${excluded}", which the server does not register`);
  }
  for (const { name } of manifest.copilot.excludedTools) {
    if (!toolNames.includes(name)) problems.push(`pack.json copilot excludes "${name}", which the server does not register`);
    if (manifest.excludedTools.includes(name)) problems.push(`pack.json copilot excludes "${name}", which the whole pack already excludes`);
  }
  for (const skill of skills) problems.push(...validateSkill(skill, toolNames, manifest.excludedTools));
  problems.push(...validateToolMetadata(tools));
  problems.push(...pluginIconProblems(pack.pluginIcon));

  const changelogVersion = topChangelogVersion(changelog);
  if (changelogVersion !== manifest.version) {
    problems.push(`CHANGELOG.md top entry is ${changelogVersion ?? 'missing'}, pack.json is ${manifest.version}`);
  }
  if (!compatibility.entries.some((entry) => entry.packVersion === manifest.version)) {
    problems.push(`compatibility.json has no entry for pack version ${manifest.version}`);
  }
  return problems;
}

function pluginIconProblems(icon: Uint8Array): string[] {
  const dimensions = pngDimensions(icon);
  if (!dimensions) return [`${PLUGIN_ICON_PATH} is not a PNG`];
  const { width, height } = dimensions;
  const problems: string[] = [];
  if (width !== height || width < PLUGIN_ICON_MIN_PX || width > PLUGIN_ICON_MAX_PX) {
    problems.push(`${PLUGIN_ICON_PATH} is ${width}x${height}, must be square and 512 to 2048 px`);
  }
  if (icon.length >= PLUGIN_ICON_MAX_BYTES) problems.push(`${PLUGIN_ICON_PATH} is 2 MB or more`);
  return problems;
}
