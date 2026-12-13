import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import {
  buildCopilotPackage,
  copilotPackageProblems,
  jpegDimensions,
  pngDimensions,
  screenshotProblems,
  toCopilotArchive,
} from './copilot-package.js';
import { loadSkillPack } from './load-pack.js';
import { loadToolSnapshot } from './tool-snapshot.js';

import type { PackFiles } from './build-pack.js';
import type { PackManifest } from './pack-schema.js';
import type { ListedTool } from './tool-snapshot.js';

const pack = loadSkillPack();
const listedTools = loadToolSnapshot().tools.filter((tool) => !pack.manifest.excludedTools.includes(tool.name));
const VAULT_URI = 'https://adge-mcp.vault.azure.net/';

function build(manifest: PackManifest = pack.manifest, tools: readonly ListedTool[] = listedTools): PackFiles {
  return buildCopilotPackage(manifest, tools, pack.copilotIcons);
}

function json(files: PackFiles, path: string) {
  const content = files[path];
  if (typeof content !== 'string') throw new Error(`${path} is not a text file`);
  return JSON.parse(content);
}

/** A PNG signature and IHDR header claiming the given size; enough for the size check. */
function pngHeader(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

/** A JPEG start, an APP0 segment, then a baseline start-of-frame claiming the given size. */
function jpegHeader(width: number, height: number): Uint8Array {
  const app0 = [0xff, 0xe0, 0x00, 0x04, 0x00, 0x00];
  const frame = [0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x03];
  return new Uint8Array([0xff, 0xd8, ...app0, ...frame]);
}

describe('buildCopilotPackage', () => {
  it('should pass the manifest schema, the ASCII rule and the icon sizes', () => {
    expect(copilotPackageProblems(build())).toEqual([]);
  });

  it('should point the agent connector at the remote server and the tool file', () => {
    const [connector] = json(build(), 'manifest.json').agentConnectors;

    expect(connector.toolSource.remoteMcpServer).toMatchObject({
      mcpServerUrl: 'https://mcp.adge.ai/mcp',
      mcpToolDescription: { file: 'mcptools.json' },
      authorization: { type: 'AzureKeyVault' },
    });
  });

  it('should give the app manifest the Copilot app version, not the pack version', () => {
    const manifest = { ...pack.manifest, version: '0.9.0', copilot: { ...pack.manifest.copilot, appVersion: '2.1.0' } };

    expect(json(build(manifest), 'manifest.json').version).toBe('2.1.0');
  });

  it('should reference the Key Vault once pack.json names it', () => {
    const manifest = { ...pack.manifest, copilot: { ...pack.manifest.copilot, keyVaultUri: VAULT_URI } };
    const [connector] = json(build(manifest), 'manifest.json').agentConnectors;

    expect(connector.toolSource.remoteMcpServer.authorization).toEqual({ type: 'AzureKeyVault', referenceId: VAULT_URI });
  });

  it('should give every listed tool its input schema', () => {
    const tools: { name: string; inputSchema: unknown }[] = json(build(), 'mcptools.json').tools;

    expect(tools.map(({ name, inputSchema }) => ({ name, inputSchema }))).toEqual(
      listedTools.map(({ name, inputSchema }) => ({ name, inputSchema })),
    );
  });

  it('should say in the intro that the package is not ready while the vault is unset', () => {
    const manifest = { ...pack.manifest, copilot: { ...pack.manifest.copilot, keyVaultUri: null } };

    expect(build(manifest)['intro.md']).toContain('The Azure Key Vault reference is not set yet');
  });

  it('should drop the vault warning from the intro once the vault is set', () => {
    const manifest = { ...pack.manifest, copilot: { ...pack.manifest.copilot, keyVaultUri: VAULT_URI } };

    expect(build(manifest)['intro.md']).not.toContain('Key Vault reference is not set');
  });

  it('should have the intro sections Microsoft asks for', () => {
    const headings = String(build()['intro.md']).match(/^## .+$/gm);

    expect(headings).toEqual(['## Tools', '## Setup', '## Authentication', '## Known issues and limitations', '## Support']);
  });
});

describe('copilotPackageProblems', () => {
  it('should report a non-ASCII character with its code point', () => {
    const [tool] = listedTools;
    const files = build(pack.manifest, [{ ...tool, description: 'Reads data — fast.' }]);

    expect(copilotPackageProblems(files)).toEqual(['mcptools.json: non-ASCII character "—" (U+2014)']);
  });

  it('should report a manifest that breaks the schema', () => {
    const manifest = { ...pack.manifest, title: 'A title far longer than the thirty characters allowed' };

    expect(copilotPackageProblems(build(manifest))).toEqual([
      expect.stringMatching(/^manifest\.json: \/name\/short must NOT have more than 30 characters$/),
    ]);
  });

  it('should report an icon of the wrong size', () => {
    const files = { ...build(), 'Color.png': pngHeader(128, 128) };

    expect(copilotPackageProblems(files)).toEqual(['Color.png is 128x128, must be 192x192']);
  });

  it('should report an icon that is not a PNG', () => {
    const files = { ...build(), 'Outline.png': new Uint8Array([1, 2, 3]) };

    expect(copilotPackageProblems(files)).toEqual(['Outline.png is not a PNG']);
  });
});

describe('toCopilotArchive', () => {
  it('should put every file at the archive root', () => {
    const files = build();

    expect(Object.keys(unzipSync(toCopilotArchive(files))).sort()).toEqual(Object.keys(files).sort());
  });

  it('should build the same bytes from the same files', () => {
    const files = build();

    expect(toCopilotArchive(files)).toEqual(toCopilotArchive(files));
  });
});

describe('pngDimensions', () => {
  it('should read the size from the PNG header', () => {
    expect(pngDimensions(pngHeader(192, 192))).toEqual({ width: 192, height: 192 });
  });

  it('should return null for bytes that are not a PNG', () => {
    expect(pngDimensions(new Uint8Array(24))).toBeNull();
  });
});

describe('screenshotProblems', () => {
  it('should accept PNG and JPEG screenshots at 1366x768', () => {
    const screenshots = [
      { file: '1-insights.png', bytes: pngHeader(1366, 768) },
      { file: '2-personas.jpg', bytes: jpegHeader(1366, 768) },
    ];

    expect(screenshotProblems(screenshots)).toEqual([]);
  });

  it('should report a screenshot of the wrong size', () => {
    expect(screenshotProblems([{ file: 'a.png', bytes: pngHeader(1920, 1080) }])).toEqual([
      'screenshots/a.png is 1920x1080, must be 1366x768',
    ]);
  });

  it('should report more than five screenshots', () => {
    const screenshots = Array.from({ length: 6 }, (_, index) => ({ file: `${index}.png`, bytes: pngHeader(1366, 768) }));

    expect(screenshotProblems(screenshots)).toEqual(['6 screenshots, at most 5 are allowed']);
  });

  it('should report a file type Microsoft does not take', () => {
    expect(screenshotProblems([{ file: 'a.webp', bytes: new Uint8Array() }])).toEqual([
      'screenshots/a.webp must be a .png, .jpg or .jpeg file',
    ]);
  });

  it('should report a screenshot over 1,024 KB', () => {
    const bytes = new Uint8Array(1024 * 1024 + 1);
    bytes.set(pngHeader(1366, 768));

    expect(screenshotProblems([{ file: 'a.png', bytes }])).toEqual(['screenshots/a.png is over 1,024 KB']);
  });
});

describe('jpegDimensions', () => {
  it('should read the size from the start-of-frame segment', () => {
    expect(jpegDimensions(jpegHeader(1366, 768))).toEqual({ width: 1366, height: 768 });
  });

  it('should return null for bytes that are not a JPEG', () => {
    expect(jpegDimensions(pngHeader(1366, 768))).toBeNull();
  });
});
