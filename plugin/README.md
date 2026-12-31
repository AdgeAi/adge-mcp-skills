# Adge

Adge brings creative intelligence from Adge Nexus into Claude: competitor and own-brand ad insights, creative
examples, personas, scripts and briefs.

## What is in the plugin

- **The Adge connector** (`https://mcp.adge.ai/mcp`). It works as you: Claude sees only the organisations and the
  data your Adge Nexus account can see.
- **Competitor analysis** (`adge-comp-panel-persona-analysis`): reads what your competitors run, from public ad
  libraries, as a weekly, monthly or quarterly report for your role.
- **Own-ads analysis** (`adge-core-cadence-analysis`): reads how your own ads perform, from the ad accounts your
  organisation connected to Nexus.

## Before you start

You need an Adge Nexus account with MCP access. Adge creates accounts for customers, and your Adge admin turns on
MCP access. The tools you see follow the permissions on your account.

## Install in Claude Code

```text
/plugin install adge --marketplace AdgeAi/adge-mcp-skills
```

Then run `/mcp`, choose **adge**, and select **Authenticate** to sign in.

## Try it

- "How did our main competitor's Meta ads change over the last 30 days?"
- "Give me the weekly report on our own ads."
- "Show me five TikTok ads from competitors that open with a problem-solution hook."

## Support and privacy

- User guide: [Adge for Claude](https://github.com/AdgeAi/adge-mcp-skills#readme)
- Support: [info@adge.ai](mailto:info@adge.ai)
- Privacy policy: [adge.ai/Privacy-Policy](https://adge.ai/Privacy-Policy)
