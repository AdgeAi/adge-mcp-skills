import { buildCopilotPackage, copilotPackageProblems, screenshotProblems } from './copilot-package.js';
import { LICENSE_FILE, PLUGIN_DIR, PLUGIN_ICON_PATH, PLUGIN_README_FILE } from './load-pack.js';
import { REGISTRY_SERVER_SCHEMA_URL, registryServerSchema } from './pack-schema.js';
import { reviewCaseProblems } from './review-cases.js';
import { validateSkillPack } from './validate-pack.js';

import type { SkillPackSource } from './load-pack.js';
import type { PackAdapter, PackManifest } from './pack-schema.js';
import type { ListedTool } from './tool-snapshot.js';

/** Generated files, keyed by path relative to the build output folder. Icons are bytes. */
export type PackFiles = Record<string, string | Uint8Array>;

const MCP_SERVER_KEY = 'adge';
/** The README heading that lists the support address. */
const README_SUPPORT_ANCHOR = '#support-and-privacy';

function toJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/** The Claude plugin manifests, keyed by path relative to the plugin root. */
function pluginManifestFiles(manifest: PackManifest): Record<string, string> {
  return {
    '.claude-plugin/plugin.json': toJson({
      name: manifest.name,
      displayName: manifest.publisher,
      description: manifest.description,
      version: manifest.version,
      author: { name: manifest.publisher, url: manifest.websiteUrl },
      homepage: manifest.websiteUrl,
      repository: manifest.repositoryUrl,
      license: manifest.license,
      icon: `./${PLUGIN_ICON_PATH}`,
      // One policy and one set of terms cover every vendor listing; the Copilot fields hold them.
      privacyPolicyUrl: manifest.copilot.developer.privacyUrl,
      termsOfServiceUrl: manifest.copilot.developer.termsOfUseUrl,
      documentationUrl: `${manifest.repositoryUrl}#readme`,
      supportUrl: `${manifest.repositoryUrl}${README_SUPPORT_ANCHOR}`,
    }),
    '.mcp.json': toJson({ mcpServers: { [MCP_SERVER_KEY]: { type: 'http', url: manifest.remoteUrl } } }),
  };
}

/**
 * Every generated file checked in to the repository: the plugin's manifests and licence under `plugin/`,
 * plus a one-plugin marketplace catalog at the root, so `/plugin install <name> --marketplace <owner>/<repo>`
 * works in one step. The catalog stays out of `plugin/`, which the Anthropic directory takes as it is.
 */
export function checkedInFiles({ manifest, licenseText }: SkillPackSource): Record<string, string> {
  const pluginFiles = { ...pluginManifestFiles(manifest), [LICENSE_FILE]: licenseText };
  return {
    ...Object.fromEntries(Object.entries(pluginFiles).map(([path, content]) => [`${PLUGIN_DIR}/${path}`, content])),
    '.claude-plugin/marketplace.json': toJson({
      name: manifest.name,
      owner: { name: manifest.publisher },
      description: manifest.description,
      plugins: [{ name: manifest.name, source: `./${PLUGIN_DIR}`, description: manifest.description }],
    }),
  };
}

/** The README line that installs the plugin from this repository's marketplace. */
export function marketplaceInstallCommand(manifest: PackManifest): string {
  const ownerAndRepo = new URL(manifest.repositoryUrl).pathname.slice(1);
  return `/plugin install ${manifest.name} --marketplace ${ownerAndRepo}`;
}

function buildClaudePlugin({ manifest, skills, pluginIcon, pluginReadme, licenseText }: SkillPackSource): PackFiles {
  const files: PackFiles = {
    ...pluginManifestFiles(manifest),
    [PLUGIN_ICON_PATH]: pluginIcon,
    [PLUGIN_README_FILE]: pluginReadme,
    [LICENSE_FILE]: licenseText,
  };
  for (const skill of skills) files[`skills/${skill.folder}/SKILL.md`] = skill.text;
  return files;
}

function buildRegistryServer(manifest: PackManifest): PackFiles {
  const server = registryServerSchema.parse({
    $schema: REGISTRY_SERVER_SCHEMA_URL,
    name: manifest.registry.name,
    title: manifest.title,
    description: manifest.registry.description,
    version: manifest.version,
    websiteUrl: manifest.websiteUrl,
    repository: { url: manifest.repositoryUrl, source: 'github' },
    remotes: [{ type: 'streamable-http', url: manifest.remoteUrl }],
  });
  return { 'server.json': toJson(server) };
}

/** The tools the Copilot listing carries: the pack's listed tools minus the Copilot-only exclusions. */
export function copilotTools(manifest: PackManifest, listedTools: readonly ListedTool[]): ListedTool[] {
  const excluded = new Set(manifest.copilot.excludedTools.map((tool) => tool.name));
  return listedTools.filter((tool) => !excluded.has(tool.name));
}

function underFolder(folder: string, files: PackFiles): PackFiles {
  return Object.fromEntries(Object.entries(files).map(([path, content]) => [`${folder}/${path}`, content]));
}

/**
 * Builds every adapter the compatibility matrix lists for this pack version.
 * Throws on any validation problem, so a build that completes is a pack that passed.
 */
export function buildSkillPack(pack: SkillPackSource, tools: readonly ListedTool[]): PackFiles {
  const problems = validateSkillPack(pack, tools);
  if (problems.length > 0) throw new Error(`Skill pack is not valid:\n- ${problems.join('\n- ')}`);

  const { manifest } = pack;
  const listedTools = tools.filter((tool) => !manifest.excludedTools.includes(tool.name));
  const builders: Record<PackAdapter, () => PackFiles> = {
    'claude-plugin': () => buildClaudePlugin(pack),
    'mcp-registry': () => buildRegistryServer(manifest),
    copilot: () => {
      const tools = copilotTools(manifest, listedTools);
      const files = buildCopilotPackage(manifest, tools, pack.copilotIcons);
      const copilotProblems = [
        ...copilotPackageProblems(files),
        ...screenshotProblems(pack.copilotScreenshots),
        ...reviewCaseProblems(pack.reviewCases, tools.map((tool) => tool.name)),
      ];
      if (copilotProblems.length > 0) throw new Error(`Copilot package is not valid:\n- ${copilotProblems.join('\n- ')}`);
      return files;
    },
  };
  const adapters = pack.compatibility.entries.find((entry) => entry.packVersion === manifest.version)?.adapters ?? [];

  return Object.assign({}, ...adapters.map((adapter) => underFolder(adapter, builders[adapter]())));
}
