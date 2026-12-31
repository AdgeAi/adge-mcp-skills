# Adge MCP skill pack changelog

Newest entry first. The top entry's version must equal `pack.json`. How to release: [`MAINTAINING.md`](MAINTAINING.md).

## 0.3.4 - 2026-12-31

- The Claude plugin moved to its own folder, `plugin/`, with a README and the licence. The Anthropic directory scans
  every file it is pointed at and refuses the repository's build tooling, so it now gets the folder only.
- The install command does not change: the marketplace catalog at the root points at `plugin/`.
- Not published to any vendor.

## 0.3.3 - 2026-12-31

- `tools.json` is refreshed from nexus `132a681`, the version on production. The same 32 tools. 27 descriptions
  now say only what the tool does, takes and returns.
- New optional inputs: `focus` and `adSource` on the insight and creative tools that support them, and `adgeMade`
  on `nexus_get_drilldown_creatives`.
- The Copilot package, not submitted to Microsoft yet, carries the same new descriptions.
- Not published to any vendor.

## 0.3.2 - 2026-12-30

- The competitor skill says how to get example ads for the user's brand when it is not the organisation's default
  brand.
- Not published to any vendor.

## 0.3.1 - 2026-12-30

- Both skills follow the Anthropic directory policy. The welcome with presets is shown only when a chat starts
  without a clear request, it no longer overrides other instructions, and name, company and role come only from
  the chat or an Adge tool, never from saved memory or a profile. "Use only the Adge MCP tools" is now "take ad
  figures and examples from the Adge tools".
- Both skills match the current tools: Stick Rate, Stick Status and Creative Lifespan definitions, ad account
  filters, industry and brand inputs for competitor example ads, tag filters on topic rows, opportunity findings,
  and what Google covers on competitor data.
- The Claude plugin manifest carries `displayName`, `documentationUrl` and `supportUrl`.
- Not published to any vendor.

## 0.3.0 - 2026-12-13

- `tools.json` lists only the tools a customer account can be granted: 32 tools. `excludedTools` in `pack.json`
  is now empty, and the Copilot exclude list keeps the two bot tools only. The Copilot listing still carries 30
  tools.
- `tools.json` is refreshed from nexus `b7b5411`. `nexus_get_brand_performance` takes an optional
  `accountGroups` input, and `nexus_list_filter_options` lists account groups for the platforms passed in
  `chosen.platforms`.
- Both skills drop two lines about tools that customer accounts are never granted. Customers see no change.
- MIT licence: `LICENSE` at the root and in the Claude plugin bundle, and `license: "MIT"` in the plugin
  manifest, which the Anthropic directory requires.
- The repository is also a one-plugin Claude Code marketplace: the build writes `.claude-plugin/marketplace.json`,
  and the README gives the one-step install, `/plugin install adge --marketplace AdgeAi/adge-mcp-skills`.
- Published to the official MCP Registry on 2026-12-13 as `ai.adge/nexus` 0.3.0, the first version with the
  `repository` field.

## 0.2.3 - 2026-12-09

- The Claude plugin manifest carries the fields the Anthropic directory reads: `repository`, `icon`
  (`.claude-plugin/icon.png`, 1024x1024, rendered from `assets/copilot/color.svg`), `privacyPolicyUrl` and
  `termsOfServiceUrl`. The build checks the icon against the directory limits: a square PNG of 512 to
  2048 px, under 2 MB.
- `tools.json` is refreshed from nexus `154c68f`. New: `nexus_list_double_down_ideas`,
  `nexus_list_net_new_ideas`, `nexus_start_net_new_run`, `nexus_get_meta_reach` and `nexus_check_scripts`, all listed
  for Copilot, so the Copilot listing carries 30 tools. Nine write tools now report `destructiveHint: true`, and
  `nexus_get_nexus_capabilities` returns a summary unless asked for `view` or `item`.
- `README.md` is now the public user guide for the Adge connector, and the documentation URL for the Anthropic
  directory listing. The maintainer steps moved to `MAINTAINING.md`.
- The MCP Registry `server.json` carries `repository` (this repository, `source: github`). GitHub's MCP Registry
  reads it and shows the README in Copilot; its review of request 180808 stopped on the missing field. The README
  gains a GitHub Copilot in VS Code section.
- Not published to any vendor.

## 0.2.2 - 2026-12-01

- The Copilot package has its own version, `copilot.appVersion` in `pack.json`, starting at `1.0.0`. Microsoft's
  app validation in the Teams Developer Portal rejected `0.2.1`: it refuses an app version that starts with 0.
  The build checks the rule.
- Published to the official MCP Registry on 2026-12-07 as `ai.adge/nexus` 0.2.2. Not submitted to any other
  vendor.

## 0.2.1 - 2026-12-01

- The listing name is now `AdgeAI` (was `Adge`), in the Copilot package, the Claude plugin and the MCP Registry
  entry. Tool names do not change.
- The Copilot developer name is `Adge Artificial Intelligence Ltd`, the company's registered name and its
  publisher in Partner Center.
- The Copilot package points at the Azure Key Vault `https://adge-mcp-cert-kv.vault.azure.net/`, so it is
  ready to submit.
- Not published to any vendor.

## 0.2.0 - 2026-11-28

- New tools `nexus_call_bot` and `nexus_get_bot_run_status`: trigger a registered bot by its bot hash and
  track the runs you started.
- The Copilot package now follows Microsoft's MCP certification layout: an M365 app manifest v1.30 with an
  agent connector, `mcptools.json` with each tool's input schema, an intro, two icons, and one zip archive.
  The build checks the manifest against the schema, the ASCII rule and the icon sizes.
- Copilot listing assets: a square, full-bleed `Color.png` and `Outline.png` rendered from SVG sources,
  the adge.ai privacy and terms URLs, `info@adge.ai` as the support contact, and a build check for listing
  screenshots.
- Review cases and reviewer setup for Microsoft live in `review/`, and the build checks the cases.
- `tools.json` now carries each tool's input schema. Tool descriptions use ASCII only.
- Not published to any vendor.

## 0.1.0 - 2026-11-26

- First versioned pack, with two skills: `adge-comp-panel-persona-analysis` and `adge-core-cadence-analysis`.
- Adapters: Claude plugin folder, MCP Registry `server.json`, Copilot package.
- The MCP server now reports this version instead of `0.0.0`.
- Not published to any vendor.
