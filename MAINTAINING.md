# Maintaining the Adge MCP skills

How to change, validate, build and release this repository. The user guide is [`README.md`](README.md).

The skills and vendor packages that ship with the Adge MCP connector (`https://mcp.adge.ai/mcp`). This
repository is the only source: the Claude plugin is the `plugin/` folder, and the other vendor packages are built
from it.
There is no mirror.

The MCP server and its tools live in `AdgeAi/nexus`. Nothing here runs at request time.

## Where things live

| What | Path |
|---|---|
| The Claude plugin, exactly as the Anthropic directory takes it | `plugin/` |
| Skills, one folder each | `plugin/skills/<name>/SKILL.md` |
| Name, version, remote URL, excluded tools | `pack.json` |
| Release notes | `CHANGELOG.md` |
| Licence (MIT) | `LICENSE` |
| Pack version × server version × adapters | `compatibility.json` |
| The tools the server registers, with their input schemas (written by nexus) | `tools.json` |
| Copilot icons and their SVG sources, listing screenshots | `assets/copilot/` |
| Microsoft 365 app manifest schema v1.30, a local copy | `schemas/` |
| Reviewer setup and review cases (Microsoft, and other vendor reviews) | `review/` |
| Claude plugin manifests and licence (written by the build) | `plugin/.claude-plugin/plugin.json`, `plugin/.mcp.json`, `plugin/LICENSE` |
| Claude Code marketplace catalog (written by the build) | `.claude-plugin/marketplace.json` |
| Validation, adapters, build | `src/` |
| Build output (gitignored) | `dist/` |

Never edit `tools.json`, a file the build writes, or anything under `dist/` by hand.

Put nothing in `plugin/` but the plugin's own files. The directory scans the whole folder and refuses package
managers' files, scripts and other build tooling. A test fails when the folder holds a file the bundle does not.

## Set up

```bash
pnpm install
```

```bash
pnpm test
```

```bash
pnpm build
```

## What validation enforces

It runs in the tests, and the build refuses to write anything when it fails.

- Every `SKILL.md` has `name` and `description` frontmatter within the Agent Skills limits, and `name` equals
  its folder.
- Every `nexus_*` tool a skill names is in `tools.json`, and no skill names a tool listed in `excludedTools`.
- Every tool in `tools.json` has a title, `readOnlyHint` and `openWorldHint`, and every tool that writes has
  `destructiveHint`.
- The top `CHANGELOG.md` entry, `pack.json` and a `compatibility.json` entry all carry the same version.
- The checked-in Claude plugin manifests equal what the build writes.
- The Copilot `manifest.json` passes the Microsoft 365 app manifest schema v1.30 (the copy in `schemas/`).
- Every Copilot text file is ASCII only. Microsoft accepts nothing else in the manifest and the tool file, so a
  non-ASCII character fails the build; fix it in the nexus tool, not here.
- `Color.png` is 192x192 and `Outline.png` is 32x32.
- The Claude plugin icon, `plugin/.claude-plugin/icon.png`, is a square PNG of 512 to 2048 px and under 2 MB. The
  Anthropic portal takes it as the listing icon the first time the plugin is saved there and never again, so get
  it right before that.
- Every tool a review case names is in the Copilot listing, case ids are unique and match their kind, a run case
  has a result, and there is at least one negative case.

## Add or change a skill

1. Add or edit `plugin/skills/<name>/SKILL.md`. Frontmatter is one `key: value` per line.
2. Name tools by their registered name, as `tools.json` lists them.
3. Bump the version (below). A skill change with no version bump leaves Claude Code users on the cached copy.

## Refresh `tools.json`

Do this when nexus adds, renames or removes an MCP tool, or changes a title, description, hint or input. From
`packages/mcp` in a nexus checkout of `main`:

```bash
pnpm run tools:snapshot --commit "$(git rev-parse HEAD)" --out <path to this repository>/tools.json
```

Then run the tests here. A skill that names a tool the new file no longer has fails. Nothing refreshes this
file automatically, so a tool renamed in nexus is caught here only at the next refresh.

The snapshot carries only the tools a customer account can be granted. Tools for Adge staff are never in it,
so a skill cannot name them.

## Release a version

1. Pick the next semver: patch for wording, minor for a new skill or tool, major when a skill or tool is removed.
2. Set it in `pack.json`, add a `compatibility.json` entry, and add a `## <version> - <date>` entry at the top
   of `CHANGELOG.md`.
3. Run `pnpm build`, then `pnpm test`. The build rewrites the Claude plugin manifests with the new version.
4. A new tool, or a big change to a tool's description, means submitting the Copilot package to Microsoft
   again. Say so in the release notes.
5. Merge to `main`, then tag the merge commit `mcp-pack-v<version>`. Check the tag name first; the build
   refuses a tag that does not match `pack.json`:

   ```bash
   pnpm build --tag mcp-pack-v0.2.0
   ```

Tagging is manual. No workflow builds or publishes on a tag.

## What the build writes

| Folder under `dist/` | For | Contents |
|---|---|---|
| `claude-plugin/` | Claude Code and the Anthropic directory bundle | The same files as `plugin/` |
| `mcp-registry/` | Official MCP Registry | `server.json`, remote-only |
| `copilot/` | Copilot Studio | `manifest.json`, `mcptools.json`, `intro.md`, `Color.png`, `Outline.png` |

The build also zips `copilot/` into `dist/adge-copilot-<version>.zip`, with the files at the archive root. That
archive is what goes to Microsoft.

`server.json` is checked against the fields of the registry schema dated 2025-12-11. Run `mcp-publisher validate`
on it before the first publish: a published registry version cannot be changed.

## The Copilot package

It follows Microsoft's MCP certification guide
(https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-certification). The manifest-only fields are under
`copilot` in `pack.json`.

- `appId` is the app's identity at Microsoft. Never change it after the first submission.
- `appVersion` is the Copilot app's version, separate from the pack version. Microsoft's validation rejects one
  that starts with 0, and wants it higher on every resubmission. Raise it when a new package goes to Microsoft.
- `keyVaultUri` is the Azure Key Vault Microsoft reads the OAuth client from:
  `https://adge-mcp-cert-kv.vault.azure.net/`. If it is
  ever `null`, the build warns, the intro says the package is not ready, and the package must not be submitted.
- The listing name is `title` in `pack.json` ("AdgeAI"). The MCP server still reports "Nexus" as its title.
- `developer.name` is the company's registered name, `Adge Artificial Intelligence Ltd`. Keep it equal to the
  publisher name in Partner Center.
- `excludedTools` leaves tools out of the Copilot listing only, each with a reason. Microsoft's reviewers test
  every listed tool from a customer organisation, so the bot tools stay out: a bot belongs to the user who
  registered it, not to an organisation. The Claude plugin and the registry are not affected.
- `supportEmail` goes in the intro and in Partner Center. The privacy and terms URLs are the ones the adge.ai
  footer links to; both open without signing in.
- Screenshots are not in the package. Partner Center takes them on the listing page (below).
- The schema check here does not replace Microsoft's own checks. Upload the archive to the Teams Developer
  Portal and run its validation before a submission.

## Not published yet

No pack version has gone to any vendor yet. Keep the pack version below `1.0.0` until the first registry publish.
The Copilot app version (`copilot.appVersion`) is separate and starts at `1.0.0`.

## Copilot icons

Microsoft's rules (https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/design/design-teams-app-icon-store-appbar):

- `Color.png`: 192x192, a full-bleed square on a flat colour. Do not round the corners or add a border; Microsoft
  365 does both. Keep the mark inside the centre 96x96 (120x120 at most).
- `Outline.png`: 32x32, white on a transparent background.

Edit `color.svg` or `outline.svg`, then render the PNGs on macOS:

```bash
cd assets/copilot && sips -s format png color.svg --out Color.png && sips -s format png outline.svg --out Outline.png
```

The build checks the sizes only. Look at the result before committing.

## Listing screenshots

Not taken yet: they need a Copilot Studio agent in Adge's Microsoft 365 tenant. Once it exists, take three to five screenshots of
Copilot answering with Adge data, for example competitor insights, example creatives, personas, and saving a
script. Use a reviewer organisation, never a customer's data.

Save them as `assets/copilot/screenshots/<n>-<topic>.png`. When that folder exists, the build checks it: at most
five files, PNG or JPEG, 1366x768, 1,024 KB at most each. Upload them in Partner Center with the package.

