import { describe, expect, it } from 'vitest';

import {
  releaseTagProblem,
  topChangelogVersion,
  validateSkill,
  validateSkillPack,
  validateToolMetadata,
} from './validate-pack.js';

import type { SkillPackSource } from './load-pack.js';
import type { ListedTool } from './tool-snapshot.js';

const REGISTERED = ['nexus_health', 'nexus_list_scripts', 'nexus_example_excluded'];
const EXCLUDED = ['nexus_example_excluded'];

function skillText(frontmatter: string[], body = 'Call `nexus_health` first.'): string {
  return ['---', ...frontmatter, '---', '', body, ''].join('\n');
}

function validSkill(body?: string) {
  return {
    folder: 'adge-example',
    text: skillText(['name: adge-example', 'description: Checks the connector.'], body),
  };
}

function fakeTool(overrides: Partial<ListedTool> = {}): ListedTool {
  return {
    name: 'nexus_health',
    title: 'Nexus health',
    description: 'Reports status.',
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: { type: 'object' },
    ...overrides,
  };
}

/** The PNG signature and IHDR width and height: all the bytes the icon check reads. */
function pngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

function fakePack(overrides: Partial<SkillPackSource> = {}): SkillPackSource {
  return {
    manifest: {
      name: 'adge',
      title: 'Adge',
      version: '1.2.3',
      description: 'Example pack.',
      publisher: 'Adge',
      websiteUrl: 'https://adge.ai',
      remoteUrl: 'https://mcp.adge.ai/mcp',
      repositoryUrl: 'https://github.com/AdgeAi/adge-mcp-skills',
      license: 'MIT',
      registry: { name: 'ai.adge/nexus', description: 'Example.' },
      excludedTools: [],
      copilot: {
        appId: 'f95e442b-bb3f-4d7e-8491-f89bb31b90e5',
        appVersion: '1.0.0',
        connectorId: 'adge-nexus',
        shortDescription: 'Example.',
        fullDescription: 'Example pack.',
        accentColor: '#08090C',
        developer: {
          name: 'Adge',
          websiteUrl: 'https://adge.ai',
          privacyUrl: 'https://adge.ai/privacy-policy',
          termsOfUseUrl: 'https://adge.ai/terms-of-service',
        },
        supportEmail: 'info@adge.ai',
        excludedTools: [],
        keyVaultUri: null,
      },
    },
    compatibility: { entries: [{ packVersion: '1.2.3', minServerVersion: '1.2.3', adapters: ['mcp-registry'] }] },
    changelog: '# Changelog\n\n## 1.2.3 - 2026-11-26\n\n- First.\n',
    skills: [validSkill()],
    copilotIcons: { color: new Uint8Array(), outline: new Uint8Array() },
    pluginIcon: pngHeader(1024, 1024),
    pluginReadme: '# Adge\n',
    licenseText: 'MIT License\n',
    copilotScreenshots: [],
    reviewCases: { status: 'not_run', cases: [] },
    ...overrides,
  };
}

describe('validateSkillPack Copilot exclusions', () => {
  function packExcludingForCopilot(name: string, packExcluded: string[] = []) {
    const pack = fakePack();
    return {
      ...pack,
      manifest: {
        ...pack.manifest,
        excludedTools: packExcluded,
        copilot: { ...pack.manifest.copilot, excludedTools: [{ name, reason: 'Example.' }] },
      },
    };
  }

  it('should report a Copilot exclusion the server does not register', () => {
    expect(validateSkillPack(packExcludingForCopilot('nexus_made_up_tool'), [fakeTool()])).toContain(
      'pack.json copilot excludes "nexus_made_up_tool", which the server does not register',
    );
  });

  it('should report a Copilot exclusion the whole pack already excludes', () => {
    expect(validateSkillPack(packExcludingForCopilot('nexus_health', ['nexus_health']), [fakeTool()])).toContain(
      'pack.json copilot excludes "nexus_health", which the whole pack already excludes',
    );
  });
});

describe('validateSkill', () => {
  it('should accept a skill that names only registered, included tools', () => {
    expect(validateSkill(validSkill(), REGISTERED, EXCLUDED)).toEqual([]);
  });

  it.each([
    ['name', ['description: Checks the connector.']],
    ['description', ['name: adge-example']],
  ])('should report a skill whose frontmatter has no %s', (field, frontmatter) => {
    const problems = validateSkill({ folder: 'adge-example', text: skillText(frontmatter) }, REGISTERED, EXCLUDED);

    expect(problems).toEqual([expect.stringContaining(`adge-example: frontmatter ${field}`)]);
  });

  it('should report a tool name the server does not register', () => {
    const problems = validateSkill(validSkill('Call `nexus_made_up_tool`.'), REGISTERED, EXCLUDED);

    expect(problems).toEqual(['adge-example: names "nexus_made_up_tool", which the server does not register']);
  });

  it('should report a tool the pack excludes', () => {
    const problems = validateSkill(validSkill('Call `nexus_example_excluded`.'), REGISTERED, EXCLUDED);

    expect(problems).toEqual(['adge-example: names "nexus_example_excluded", which the pack excludes']);
  });

  it('should report a frontmatter name that differs from the folder', () => {
    const skill = { folder: 'adge-other', text: validSkill().text };

    expect(validateSkill(skill, REGISTERED, EXCLUDED)).toEqual([
      'adge-other: frontmatter name "adge-example" must equal the folder name',
    ]);
  });

  it.each(['claude-helper', 'adge-anthropic-tips', 'Adge_Example'])(
    'should report the skill name %s',
    (name) => {
      const skill = { folder: name, text: skillText([`name: ${name}`, 'description: Checks the connector.']) };

      expect(validateSkill(skill, REGISTERED, EXCLUDED)).toEqual([expect.stringContaining('frontmatter name')]);
    },
  );

  it('should read a double-quoted frontmatter value as its text', () => {
    const skill = {
      folder: 'adge-example',
      text: skillText(['name: "adge-example"', 'description: "Checks the connector."']),
    };

    expect(validateSkill(skill, REGISTERED, EXCLUDED)).toEqual([]);
  });

  it('should report a file with no frontmatter fence', () => {
    const problems = validateSkill({ folder: 'adge-example', text: '# Just a heading\n' }, REGISTERED, EXCLUDED);

    expect(problems).toEqual(['adge-example: SKILL.md must start with a --- frontmatter fence']);
  });
});

describe('validateToolMetadata', () => {
  it('should accept a read tool with a title and hints', () => {
    expect(validateToolMetadata([fakeTool()])).toEqual([]);
  });

  it.each([
    ['no title', { title: ' ' }, 'nexus_health: no title'],
    ['no annotations', { annotations: undefined }, 'nexus_health: no readOnlyHint'],
    [
      'a write with no destructiveHint',
      { annotations: { readOnlyHint: false, openWorldHint: false } },
      'nexus_health: writes but has no destructiveHint',
    ],
    ['no openWorldHint', { annotations: { readOnlyHint: true } }, 'nexus_health: no openWorldHint'],
  ])('should report a tool with %s', (_case, overrides, problem) => {
    expect(validateToolMetadata([fakeTool(overrides)])).toEqual([problem]);
  });
});

describe('topChangelogVersion', () => {
  it('should return the first entry heading', () => {
    expect(topChangelogVersion('# Log\n\n## 0.2.0 - 2026-12-01\n\n## 0.1.0 - 2026-11-26\n')).toBe('0.2.0');
  });

  it('should return null when no entry exists', () => {
    expect(topChangelogVersion('# Log\n')).toBeNull();
  });
});

describe('releaseTagProblem', () => {
  it('should accept the tag for the pack version', () => {
    expect(releaseTagProblem('mcp-pack-v1.2.3', '1.2.3')).toBeNull();
  });

  it.each([
    ['v1.2.3', 'tag "v1.2.3" must start with mcp-pack-v'],
    ['mcp-pack-v1.2', 'tag "mcp-pack-v1.2" must end in MAJOR.MINOR.PATCH'],
    ['mcp-pack-v1.2.4', 'tag "mcp-pack-v1.2.4" does not match pack.json version 1.2.3'],
  ])('should refuse the tag %s', (tag, problem) => {
    expect(releaseTagProblem(tag, '1.2.3')).toBe(problem);
  });
});

describe('validateSkillPack', () => {
  it('should accept a consistent pack', () => {
    expect(validateSkillPack(fakePack(), [fakeTool()])).toEqual([]);
  });

  it('should report a changelog whose top entry is another version', () => {
    const pack = fakePack({ changelog: '## 1.2.2 - 2026-11-01\n' });

    expect(validateSkillPack(pack, [fakeTool()])).toEqual(['CHANGELOG.md top entry is 1.2.2, pack.json is 1.2.3']);
  });

  it('should report a pack version missing from the compatibility matrix', () => {
    const pack = fakePack({
      compatibility: { entries: [{ packVersion: '1.0.0', minServerVersion: '1.0.0', adapters: ['copilot'] }] },
    });

    expect(validateSkillPack(pack, [fakeTool()])).toEqual(['compatibility.json has no entry for pack version 1.2.3']);
  });

  it('should report an excluded tool the server does not register', () => {
    const pack = fakePack({ manifest: { ...fakePack().manifest, excludedTools: ['gone_tool'] } });

    expect(validateSkillPack(pack, [fakeTool()])).toEqual([
      'pack.json excludes "gone_tool", which the server does not register',
    ]);
  });

  it('should report a pack with no skill', () => {
    expect(validateSkillPack(fakePack({ skills: [] }), [fakeTool()])).toEqual(['pack has no skill']);
  });
});

describe('validateSkillPack Claude plugin icon', () => {
  it('should accept a square PNG between 512 and 2048 pixels', () => {
    expect(validateSkillPack(fakePack({ pluginIcon: pngHeader(512, 512) }), [fakeTool()])).toEqual([]);
  });

  it.each([
    ['a non-PNG file', new Uint8Array([1, 2, 3]), '.claude-plugin/icon.png is not a PNG'],
    ['a small icon', pngHeader(192, 192), '.claude-plugin/icon.png is 192x192, must be square and 512 to 2048 px'],
    ['a wide icon', pngHeader(1024, 512), '.claude-plugin/icon.png is 1024x512, must be square and 512 to 2048 px'],
    ['a huge icon', pngHeader(4096, 4096), '.claude-plugin/icon.png is 4096x4096, must be square and 512 to 2048 px'],
  ])('should report %s', (_case, pluginIcon, problem) => {
    expect(validateSkillPack(fakePack({ pluginIcon }), [fakeTool()])).toEqual([problem]);
  });

  it('should report an icon of 2 MB or more', () => {
    const pluginIcon = new Uint8Array(2 * 1024 * 1024);
    pluginIcon.set(pngHeader(1024, 1024));

    expect(validateSkillPack(fakePack({ pluginIcon }), [fakeTool()])).toEqual([
      '.claude-plugin/icon.png is 2 MB or more',
    ]);
  });
});
