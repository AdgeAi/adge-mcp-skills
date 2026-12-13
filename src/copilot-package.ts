import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import AjvDraft04 from 'ajv-draft-04';
import { zipSync } from 'fflate';

import { PACK_DIR } from './pack-dir.js';

import type { ErrorObject } from 'ajv-draft-04';
import type { Zippable } from 'fflate';

import type { PackFiles } from './build-pack.js';
import type { CopilotIcons, ListingScreenshot } from './load-pack.js';
import type { PackManifest } from './pack-schema.js';
import type { ListedTool } from './tool-snapshot.js';

export const MANIFEST_SCHEMA_URL = 'https://developer.microsoft.com/json-schemas/teams/v1.30/MicrosoftTeams.schema.json';
const MANIFEST_VERSION = '1.30';
/** A local copy of `MANIFEST_SCHEMA_URL`, so validation runs offline and cannot change under us. */
const MANIFEST_SCHEMA_FILE = join('schemas', 'microsoft-365-app-manifest-v1.30.json');

const MANIFEST_FILE = 'manifest.json';
const TOOL_FILE = 'mcptools.json';
const INTRO_FILE = 'intro.md';
const COLOR_ICON_FILE = 'Color.png';
const OUTLINE_ICON_FILE = 'Outline.png';

const ICON_SIZES = { [COLOR_ICON_FILE]: 192, [OUTLINE_ICON_FILE]: 32 } as const;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;
const NON_ASCII = /[^\x00-\x7F]/g;
const SCREENSHOT_MAX_COUNT = 5;
const SCREENSHOT_WIDTH = 1366;
const SCREENSHOT_HEIGHT = 768;
const SCREENSHOT_MAX_BYTES = 1024 * 1024;
const SCREENSHOT_EXTENSIONS = /\.(png|jpe?g)$/i;
const JPEG_START = [0xff, 0xd8];
const JPEG_MARKER_PREFIX = 0xff;
/** Start-of-frame markers that carry the image size: SOF0 to SOF15, except DHT (C4), JPG (C8) and DAC (CC). */
const JPEG_SIZE_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
const KEY_VAULT_AUTHORIZATION = 'AzureKeyVault';
/** Zip entries get a fixed timestamp, so the same input always builds the same archive. */
const ARCHIVE_ENTRY_TIME = new Date('2026-01-01T00:00:00Z');

function toJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * Microsoft's MCP certification package: an M365 app manifest with one agent connector, the tool
 * file it points to, an intro and two icons. Copilot takes no skills, so none ship here.
 */
export function buildCopilotPackage(
  manifest: PackManifest,
  listedTools: readonly ListedTool[],
  icons: CopilotIcons,
): PackFiles {
  return {
    [MANIFEST_FILE]: toJson(toAppManifest(manifest)),
    [TOOL_FILE]: toJson({
      tools: listedTools.map(({ name, title, description, inputSchema, annotations }) => ({
        name,
        title,
        description,
        inputSchema,
        annotations,
      })),
    }),
    [INTRO_FILE]: toIntro(manifest, listedTools),
    [COLOR_ICON_FILE]: icons.color,
    [OUTLINE_ICON_FILE]: icons.outline,
  };
}

/** Every problem that would make Microsoft reject the package, in the order the files are checked. */
export function copilotPackageProblems(files: PackFiles): string[] {
  return [...manifestSchemaProblems(files[MANIFEST_FILE]), ...nonAsciiProblems(files), ...iconProblems(files)];
}

/** One archive with every file at its root, the form Microsoft's intake and Partner Center take. */
export function toCopilotArchive(files: PackFiles): Uint8Array {
  const entries: Zippable = {};
  for (const [path, content] of Object.entries(files)) {
    entries[path] = [typeof content === 'string' ? new TextEncoder().encode(content) : content, { mtime: ARCHIVE_ENTRY_TIME }];
  }
  return zipSync(entries);
}

function toAppManifest(manifest: PackManifest) {
  const { copilot } = manifest;
  return {
    $schema: MANIFEST_SCHEMA_URL,
    manifestVersion: MANIFEST_VERSION,
    version: copilot.appVersion,
    id: copilot.appId,
    developer: copilot.developer,
    name: { short: manifest.title, full: manifest.title },
    description: { short: copilot.shortDescription, full: copilot.fullDescription },
    icons: { color: COLOR_ICON_FILE, outline: OUTLINE_ICON_FILE },
    accentColor: copilot.accentColor,
    agentConnectors: [
      {
        id: copilot.connectorId,
        displayName: manifest.title,
        description: manifest.description,
        toolSource: {
          remoteMcpServer: {
            mcpServerUrl: manifest.remoteUrl,
            mcpToolDescription: { file: TOOL_FILE },
            // The schema requires a reference for this type. Empty until the vault exists.
            authorization: { type: KEY_VAULT_AUTHORIZATION, referenceId: copilot.keyVaultUri ?? '' },
          },
        },
      },
    ],
  };
}

function toIntro(manifest: PackManifest, tools: readonly ListedTool[]): string {
  const toolRows = tools.map(
    (tool) => `| \`${tool.name}\` | ${tool.title} | ${tool.annotations?.readOnlyHint === true ? 'Reads' : 'Writes'} |`,
  );
  const vaultIssue = manifest.copilot.keyVaultUri
    ? []
    : ['- The Azure Key Vault reference is not set yet, so this package is not ready to submit.'];
  return [
    `# ${manifest.title}`,
    '',
    manifest.copilot.fullDescription,
    '',
    `The server is \`${manifest.remoteUrl}\` (Streamable HTTP). It is run by ${manifest.copilot.developer.name}.`,
    '',
    '## Tools',
    '',
    '| Tool | Title | Reads or writes |',
    '|---|---|---|',
    ...toolRows,
    '',
    '## Setup',
    '',
    '1. Add the Adge connector to an agent.',
    '2. Sign in with an Adge account when asked. Adge grants MCP access to each account by hand.',
    '3. Ask a question about your ads, competitors, personas or scripts.',
    '',
    '## Authentication',
    '',
    'OAuth 2.0 authorization code grant with a confidential client that Adge registers for Microsoft.',
    'Its client ID and secret are in Azure Key Vault. The user signs in on the Adge sign-in page with an',
    'email and password, Google, or Microsoft. Refresh tokens rotate on every use.',
    '',
    '## Known issues and limitations',
    '',
    '- A user with no Adge account, or without MCP access, cannot use the tools after signing in.',
    '- The tools a user sees follow the permissions on their Adge account.',
    '- Some tools ask a follow-up question, such as which organisation or which ad platform to use.',
    '- Insight queries can take 30 to 90 seconds. A slow query returns a pending result to fetch again.',
    ...vaultIssue,
    '',
    '## Support',
    '',
    `Email ${manifest.copilot.supportEmail}. Privacy policy: ${manifest.copilot.developer.privacyUrl}.`,
    `Terms of service: ${manifest.copilot.developer.termsOfUseUrl}.`,
    '',
  ].join('\n');
}

function manifestSchemaProblems(manifestFile: string | Uint8Array | undefined): string[] {
  if (typeof manifestFile !== 'string') return [`${MANIFEST_FILE} is missing`];
  // The schema's only format keyword is on `$schema`; checking it would add a dependency for one field.
  // A CommonJS package: under NodeNext the default import is its module object, and `.default` is the class.
  const ajv = new AjvDraft04.default({ allErrors: true, strict: false, validateFormats: false });
  const validate = ajv.compile(JSON.parse(readFileSync(join(PACK_DIR, MANIFEST_SCHEMA_FILE), 'utf8')));
  if (validate(JSON.parse(manifestFile))) return [];
  return (validate.errors ?? []).map((error: ErrorObject) => `${MANIFEST_FILE}: ${error.instancePath || '(root)'} ${error.message}`);
}

function nonAsciiProblems(files: PackFiles): string[] {
  return Object.entries(files).flatMap(([path, content]) => {
    if (typeof content !== 'string') return [];
    const characters = [...new Set(content.match(NON_ASCII) ?? [])];
    return characters.map(
      (character) => `${path}: non-ASCII character "${character}" (U+${character.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')})`,
    );
  });
}

function iconProblems(files: PackFiles): string[] {
  return Object.entries(ICON_SIZES).flatMap(([path, size]) => {
    const content = files[path];
    if (!(content instanceof Uint8Array)) return [`${path} is missing`];
    const dimensions = pngDimensions(content);
    if (!dimensions) return [`${path} is not a PNG`];
    if (dimensions.width !== size || dimensions.height !== size) {
      return [`${path} is ${dimensions.width}x${dimensions.height}, must be ${size}x${size}`];
    }
    return [];
  });
}

/** Microsoft's store listing rules for screenshots, which Partner Center checks only on upload. */
export function screenshotProblems(screenshots: readonly ListingScreenshot[]): string[] {
  const problems: string[] = [];
  if (screenshots.length > SCREENSHOT_MAX_COUNT) {
    problems.push(`${screenshots.length} screenshots, at most ${SCREENSHOT_MAX_COUNT} are allowed`);
  }
  for (const { file, bytes } of screenshots) {
    if (!SCREENSHOT_EXTENSIONS.test(file)) {
      problems.push(`screenshots/${file} must be a .png, .jpg or .jpeg file`);
      continue;
    }
    if (bytes.length > SCREENSHOT_MAX_BYTES) problems.push(`screenshots/${file} is over 1,024 KB`);
    const dimensions = pngDimensions(bytes) ?? jpegDimensions(bytes);
    if (!dimensions) problems.push(`screenshots/${file} is not a readable PNG or JPEG`);
    else if (dimensions.width !== SCREENSHOT_WIDTH || dimensions.height !== SCREENSHOT_HEIGHT) {
      problems.push(
        `screenshots/${file} is ${dimensions.width}x${dimensions.height}, must be ${SCREENSHOT_WIDTH}x${SCREENSHOT_HEIGHT}`,
      );
    }
  }
  return problems;
}

/** Width and height from the PNG header, or null when the bytes are not a PNG. */
export function pngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < PNG_HEIGHT_OFFSET + 4 || PNG_SIGNATURE.some((byte, index) => bytes[index] !== byte)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(PNG_WIDTH_OFFSET), height: view.getUint32(PNG_HEIGHT_OFFSET) };
}

/** Width and height from a JPEG's start-of-frame segment, or null when the bytes are not a JPEG. */
export function jpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (JPEG_START.some((byte, index) => bytes[index] !== byte)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = JPEG_START.length;
  while (offset + 9 <= bytes.length) {
    if (bytes[offset] !== JPEG_MARKER_PREFIX) return null;
    const marker = bytes[offset + 1];
    if (JPEG_SIZE_MARKERS.has(marker)) {
      return { width: view.getUint16(offset + 7), height: view.getUint16(offset + 5) };
    }
    offset += 2 + view.getUint16(offset + 2);
  }
  return null;
}
