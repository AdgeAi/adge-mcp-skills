import { z } from 'zod';

export const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
/** Microsoft's app validation rejects an app version that starts with 0. */
export const COPILOT_APP_VERSION_PATTERN = /^[1-9]\d*\.\d+\.\d+$/;
export const SKILL_NAME_MAX_LENGTH = 64;
export const SKILL_DESCRIPTION_MAX_LENGTH = 1024;
export const REGISTRY_DESCRIPTION_MAX_LENGTH = 100;
export const REGISTRY_TITLE_MAX_LENGTH = 100;
export const COPILOT_SHORT_DESCRIPTION_MAX_LENGTH = 80;
export const COPILOT_FULL_DESCRIPTION_MAX_LENGTH = 4000;
export const COPILOT_DEVELOPER_NAME_MAX_LENGTH = 32;
export const COPILOT_CONNECTOR_ID_MAX_LENGTH = 64;
export const REGISTRY_SERVER_SCHEMA_URL =
  'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json';

export const PACK_ADAPTERS = ['claude-plugin', 'mcp-registry', 'copilot'] as const;
export type PackAdapter = (typeof PACK_ADAPTERS)[number];

const semverSchema = z.string().regex(SEMVER_PATTERN, 'must be MAJOR.MINOR.PATCH');

/** `pack.json`: what every vendor adapter is generated from. */
export const packManifestSchema = z.strictObject({
  /** Plugin name. Claude Code rejects a name that starts with `claude-` or `anthropic-`. */
  name: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .refine((name) => !/^(claude|anthropic)-/.test(name), 'must not start with claude- or anthropic-'),
  title: z.string().min(1).max(REGISTRY_TITLE_MAX_LENGTH),
  version: semverSchema,
  description: z.string().min(1),
  publisher: z.string().min(1),
  websiteUrl: z.url(),
  remoteUrl: z.url().startsWith('https://'),
  /** This repository. The Claude plugin listing links to it, so it must be the public GitHub URL. */
  repositoryUrl: z.url().startsWith('https://github.com/'),
  /** SPDX identifier of the licence in `LICENSE`. The Anthropic directory refuses a plugin without one. */
  license: z.string().min(1),
  registry: z.strictObject({
    name: z.string().min(3).max(200).regex(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/),
    description: z.string().min(1).max(REGISTRY_DESCRIPTION_MAX_LENGTH),
  }),
  /** Registered tools no skill may name and no listing describes. They stay on the server. */
  excludedTools: z.array(z.string().min(1)),
  /** Fields of the Microsoft 365 app manifest that the rest of `pack.json` does not carry. */
  copilot: z.strictObject({
    /** The app's GUID. Never change it once submitted: Microsoft treats a new id as a new app. */
    appId: z.uuid(),
    /**
     * The Copilot app's own version, separate from the pack's. Microsoft wants 1.0.0 or higher, and a higher one on
     * every resubmission.
     */
    appVersion: z.string().regex(COPILOT_APP_VERSION_PATTERN, 'must be MAJOR.MINOR.PATCH with MAJOR 1 or higher'),
    connectorId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(COPILOT_CONNECTOR_ID_MAX_LENGTH),
    shortDescription: z.string().min(1).max(COPILOT_SHORT_DESCRIPTION_MAX_LENGTH),
    fullDescription: z.string().min(1).max(COPILOT_FULL_DESCRIPTION_MAX_LENGTH),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    developer: z.strictObject({
      name: z.string().min(1).max(COPILOT_DEVELOPER_NAME_MAX_LENGTH),
      websiteUrl: z.url().startsWith('https://'),
      privacyUrl: z.url().startsWith('https://'),
      termsOfUseUrl: z.url().startsWith('https://'),
    }),
    /** Where users and Microsoft's reviewers reach a person. Shown in the intro and given to Partner Center. */
    supportEmail: z.email(),
    /**
     * Tools left out of the Copilot listing only, each with the reason. Microsoft's reviewers test every
     * listed tool from a customer organisation, so a tool such an account cannot call does not belong there.
     */
    excludedTools: z.array(z.strictObject({ name: z.string().min(1), reason: z.string().min(1) })),
    /** The Azure Key Vault Microsoft reads the OAuth client from. Null until it exists. */
    keyVaultUri: z
      .string()
      .regex(/^https:\/\/[a-z0-9-]+\.vault\.azure\.net\/$/, 'must be a vault URI such as https://<name>.vault.azure.net/')
      .nullable(),
  }),
});
export type PackManifest = z.infer<typeof packManifestSchema>;

/** `compatibility.json`: which server and adapters each pack version was built for. */
export const compatibilitySchema = z.strictObject({
  entries: z
    .array(
      z.strictObject({
        packVersion: semverSchema,
        minServerVersion: semverSchema,
        adapters: z.array(z.enum(PACK_ADAPTERS)).min(1),
      }),
    )
    .min(1),
});
export type Compatibility = z.infer<typeof compatibilitySchema>;

/** `SKILL.md` frontmatter, per the Agent Skills format. */
export const skillFrontmatterSchema = z.strictObject({
  name: z
    .string()
    .min(1)
    .max(SKILL_NAME_MAX_LENGTH)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, digits and hyphens only')
    .refine((name) => !/anthropic|claude/.test(name), 'must not contain anthropic or claude'),
  description: z.string().min(1).max(SKILL_DESCRIPTION_MAX_LENGTH),
});
export type SkillFrontmatter = z.infer<typeof skillFrontmatterSchema>;

/** The subset of the MCP Registry `server.json` schema a remote-only server uses. */
export const registryServerSchema = z.strictObject({
  $schema: z.literal(REGISTRY_SERVER_SCHEMA_URL),
  name: z.string().min(3).max(200).regex(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/),
  title: z.string().min(1).max(REGISTRY_TITLE_MAX_LENGTH),
  description: z.string().min(1).max(REGISTRY_DESCRIPTION_MAX_LENGTH),
  version: z.string().min(1).max(255).regex(SEMVER_PATTERN),
  websiteUrl: z.url(),
  /** GitHub's MCP Registry reads the repository from here and shows its README in Copilot. */
  repository: z.strictObject({
    url: z.url().startsWith('https://github.com/'),
    source: z.literal('github'),
  }),
  remotes: z
    .array(
      z.strictObject({
        type: z.literal('streamable-http'),
        url: z.string().regex(/^https:\/\/[^\s]+$/),
      }),
    )
    .min(1),
});
export type RegistryServer = z.infer<typeof registryServerSchema>;
