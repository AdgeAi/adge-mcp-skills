import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { buildSkillPack, checkedInFiles, marketplaceInstallCommand } from './build-pack.js';
import { loadSkillPack, PLUGIN_DIR } from './load-pack.js';
import { PACK_DIR } from './pack-dir.js';
import { packManifestSchema, registryServerSchema } from './pack-schema.js';
import { loadToolSnapshot } from './tool-snapshot.js';
import { validateSkillPack } from './validate-pack.js';

const { tools } = loadToolSnapshot();

function textFile(files: Record<string, string | Uint8Array>, path: string): string {
  const content = files[path];
  if (typeof content !== 'string') throw new Error(`${path} is not a text file`);
  return content;
}

describe('the checked-in skill pack', () => {
  const pack = loadSkillPack();

  it('should pass validation against the tool snapshot', () => {
    expect(validateSkillPack(pack, tools)).toEqual([]);
  });

  it.each(Object.entries(checkedInFiles(pack)))(
    'should have %s checked in as the build writes it',
    (path, generated) => {
      expect(readFileSync(join(PACK_DIR, path), 'utf8')).toBe(generated);
    },
  );

  it('should keep only the files of the plugin bundle in the plugin folder', () => {
    const pluginRoot = join(PACK_DIR, PLUGIN_DIR);
    const checkedIn = readdirSync(pluginRoot, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name !== '.DS_Store')
      .map((entry) => relative(pluginRoot, join(entry.parentPath, entry.name)))
      .sort();
    const bundled = Object.keys(buildSkillPack(pack, tools))
      .filter((path) => path.startsWith('claude-plugin/'))
      .map((path) => path.slice('claude-plugin/'.length))
      .sort();

    expect(checkedIn).toEqual(bundled);
  });

  it('should point the marketplace at the plugin folder', () => {
    const { plugins } = JSON.parse(checkedInFiles(pack)['.claude-plugin/marketplace.json'] ?? '');

    expect(plugins).toEqual([expect.objectContaining({ name: 'adge', source: './plugin' })]);
  });

  it('should give the marketplace install command in the README', () => {
    const readme = readFileSync(join(PACK_DIR, 'README.md'), 'utf8');

    expect(readme).toContain(marketplaceInstallCommand(pack.manifest));
  });

  it('should link plugin support to a README heading that exists', () => {
    const readme = readFileSync(join(PACK_DIR, 'README.md'), 'utf8');
    const { supportUrl } = JSON.parse(checkedInFiles(pack)[`${PLUGIN_DIR}/.claude-plugin/plugin.json`] ?? '');

    expect(supportUrl).toBe(`${pack.manifest.repositoryUrl}#support-and-privacy`);
    expect(readme).toContain('\n## Support and privacy\n');
  });

  it('should build the adapters its compatibility entry lists', () => {
    const paths = Object.keys(buildSkillPack(pack, tools)).sort();

    expect(paths).toEqual([
      'claude-plugin/.claude-plugin/icon.png',
      'claude-plugin/.claude-plugin/plugin.json',
      'claude-plugin/.mcp.json',
      'claude-plugin/LICENSE',
      'claude-plugin/README.md',
      ...pack.skills.map((skill) => `claude-plugin/skills/${skill.folder}/SKILL.md`),
      'copilot/Color.png',
      'copilot/Outline.png',
      'copilot/intro.md',
      'copilot/manifest.json',
      'copilot/mcptools.json',
      'mcp-registry/server.json',
    ]);
  });

  it('should build a registry server.json with one streamable-http remote', () => {
    const files = buildSkillPack(pack, tools);

    expect(registryServerSchema.parse(JSON.parse(textFile(files, 'mcp-registry/server.json')))).toMatchObject({
      name: 'ai.adge/nexus',
      version: pack.manifest.version,
      remotes: [{ type: 'streamable-http', url: 'https://mcp.adge.ai/mcp' }],
    });
  });

  it('should give the registry server.json the GitHub repository', () => {
    const files = buildSkillPack(pack, tools);

    expect(JSON.parse(textFile(files, 'mcp-registry/server.json')).repository).toEqual({
      url: 'https://github.com/AdgeAi/adge-mcp-skills',
      source: 'github',
    });
  });

  it('should point the Claude plugin at the remote server', () => {
    const files = buildSkillPack(pack, tools);

    expect(JSON.parse(textFile(files, 'claude-plugin/.mcp.json'))).toEqual({
      mcpServers: { adge: { type: 'http', url: 'https://mcp.adge.ai/mcp' } },
    });
  });

  it('should leave excluded tools out of the Copilot tool file', () => {
    const files = buildSkillPack(pack, tools);
    const listed: string[] = JSON.parse(textFile(files, 'copilot/mcptools.json')).tools.map(
      (tool: { name: string }) => tool.name,
    );

    expect(listed.filter((name) => pack.manifest.excludedTools.includes(name))).toEqual([]);
  });
});

describe('the Copilot tool file', () => {
  const pack = loadSkillPack();
  const listed: string[] = JSON.parse(textFile(buildSkillPack(pack, tools), 'copilot/mcptools.json')).tools.map(
    (tool: { name: string }) => tool.name,
  );

  it('should leave out the Copilot-only exclusions', () => {
    const copilotExcluded = pack.manifest.copilot.excludedTools.map((tool) => tool.name);

    expect(listed.filter((name) => copilotExcluded.includes(name))).toEqual([]);
  });

  it('should list the 30 tools a customer organisation can call', () => {
    expect(listed).toHaveLength(30);
  });
});

describe('buildSkillPack', () => {
  it('should refuse to build a pack that fails validation', () => {
    const pack = loadSkillPack();
    const broken = { ...pack, changelog: '## 9.9.9 - 2026-11-26\n' };

    expect(() => buildSkillPack(broken, tools)).toThrow('CHANGELOG.md top entry is 9.9.9');
  });
});

describe('packManifestSchema', () => {
  const checkedIn = JSON.parse(readFileSync(join(PACK_DIR, 'pack.json'), 'utf8'));

  it.each(['0.2.1', '0.1.0'])('should reject the Copilot app version %s, which starts with 0', (appVersion) => {
    const manifest = { ...checkedIn, copilot: { ...checkedIn.copilot, appVersion } };

    expect(packManifestSchema.safeParse(manifest).success).toBe(false);
  });
});
