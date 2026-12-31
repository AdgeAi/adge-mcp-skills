# Adge for Claude and GitHub Copilot

Adge brings creative intelligence from Adge Nexus into Claude and GitHub Copilot. Ask how your ads and your competitors' ads perform,
see which topics, hooks and formats drive results, browse example creatives, explore personas, and turn what you
find into scripts and briefs that you save back to Nexus.

The connector works as you: Claude sees only the organisations and the data your Adge Nexus account can see.

## Before you start

- **An Adge Nexus account.** You sign in with the same account you use at [nexus.adge.ai](https://nexus.adge.ai).
  There is no self-service sign-up: Adge creates accounts for customers.
- **MCP access on that account.** It is off by default. Ask your Adge admin, or your Adge contact, to turn on
  access for chat clients. Your admin also decides which Adge tools your role can use.
- **A Claude plan with connectors.** Claude Free allows one custom connector; paid plans allow more.

## Connect Adge to Claude

### From the connector directory

1. In Claude, open **Customize → Connectors** and browse the directory.
2. Find **Adge** and select **Connect**.
3. A browser window opens the Adge Nexus sign-in page. Sign in the way you usually do: email and password,
   Google, or Microsoft.
4. Review what Claude is asking for and select **Approve**. The window closes and Adge shows as connected.
5. Check it works: ask Claude *"Is Nexus MCP healthy?"*

**Team and Enterprise:** an organisation owner first adds Adge under **Organization settings → Connectors**.
Each member then connects and signs in with their own Adge account.

### By URL (Claude Code, or before the listing appears)

Use this server URL in any client:

```text
https://mcp.adge.ai/mcp
```

- **claude.ai and Claude Desktop:** **Customize → Connectors → Add custom connector**, paste the URL, leave the
  OAuth client ID and secret empty, then **Add** and **Connect**.
- **Claude Code:**

  ```bash
  claude mcp add --transport http adge https://mcp.adge.ai/mcp
  ```

  Then run `/mcp`, choose **adge**, and select **Authenticate** to sign in.

Do not paste an API key or token. Adge uses your browser sign-in only.

### As a Claude Code plugin

The plugin adds the Adge skills as well as the connector. In Claude Code 2.1.275 or later, run:

```text
/plugin install adge --marketplace AdgeAi/adge-mcp-skills
```

Then run `/mcp`, choose **adge**, and select **Authenticate** to sign in.

## Connect Adge to GitHub Copilot in VS Code

1. In VS Code, run **MCP: Add Server…** from the Command Palette, choose **HTTP**, paste
   `https://mcp.adge.ai/mcp`, and name it `adge`. Or add it to `.vscode/mcp.json` yourself:

   ```json
   {
     "servers": {
       "adge": { "type": "http", "url": "https://mcp.adge.ai/mcp" }
     }
   }
   ```

2. Start the server. A browser window opens the Adge Nexus sign-in page; sign in and approve.
3. In Copilot Chat, switch to **Agent** mode and check it works: ask *"Is Nexus MCP healthy?"*

## What you can ask

Questions about ad performance need an ad platform (Meta, TikTok or YouTube) and a date range. If you leave them
out, Claude asks before it reads any data.

**Competitors**

- *"How did our main competitor's Meta ads change over the last 30 days compared with our benchmark brands?"*
- *"Show me five TikTok creatives from competitors that open with a problem-solution hook."*
- *"Which personas do our competitors' ads target?"*
- *"Find competitor ads whose voice-over mentions 'immediate relief'."*

**Your own ads** (from the ad accounts your organisation connected to Nexus)

- *"Which of our Meta ads had the best CPA last month, and what do they have in common?"*
- *"What is the reach and frequency of our current Meta campaign?"*
- *"Show our top creatives by spend for the last 30 days."*

**Ideas and scripts**

- *"What are our Double Down ideas from the last 90 days?"*
- *"Show our latest Net New ideas."*
- *"Write a 30-second script for our top persona using our Brand Brain, then save it to a new set in Nexus."*
- *"List my scripts, and restore yesterday's version of the summer launch script."*

**About Nexus**

- *"What can I do in Nexus with my role?"*
- *"What does Nexus offer?"*

If you belong to more than one Adge organisation, name it in your question, or Claude asks which one to use.

## What the connector can do

| Area | What Claude can do |
|---|---|
| Competitor insights | Read creative-output metrics, topics, trends and example creatives from public ad libraries for the brands in your industry. |
| Your own performance | Read spend, efficiency and topic performance from your connected ad accounts, and Meta reach and frequency. |
| Personas | Read your organisation's persona library and the personas competitor ads target. |
| Opportunities and ideas | Read your Opportunity Hub, Double Down ideas and Net New ideas. |
| Brand Brain | Read your brand's rules, claims and tone, so scripts follow them. |
| Scripts and briefs | Save scripts and briefs you wrote with Claude, then list, read, edit, delete and restore scripts. |
| Script checks | Check scripts against your Brand Brain and a production check. |
| Net New runs | Start a new Net New run for chosen personas or products. |

You see only the tools your Adge role allows. A colleague with a different role may see more or fewer.

## How Adge keeps you in control

- **Nothing in Nexus changes without your yes.** Every save, edit, delete or restore first shows what will change
  and waits for you to confirm. Saving a script asks which set to use; Claude never picks one for you.
- **Changes can be undone.** An edit or a rollback adds a new version, and a deleted script can be restored with
  every version.
- **Runs that use compute are offered, not started.** A Net New run and a script check take time and processing.
  Adge tells Claude to offer them and to start one only when you ask or agree. Claude may also ask your permission
  before it uses any connector tool, depending on your Claude settings.
- **Your permissions apply.** Adge checks your account's access on every request. If your admin removes a
  permission, the next request is refused.
- **Claude's own data stays with Claude.** Adge receives only what each request needs. It does not read your
  chats, files or Claude's memory.

## Sign-in and sessions

- Your sign-in gives Claude a token that works for this connector only. It cannot be used to sign in to the
  Nexus web app, and disconnecting Claude does not sign you out of Nexus.
- Claude renews the token on its own while you use it. If you don't use Adge in Claude for 30 days, you sign in
  again.
- To disconnect, open **Customize → Connectors** in Claude and choose **Disconnect** on Adge.

## Troubleshooting

| What you see | What to do |
|---|---|
| "Your role does not allow connecting external chat clients" | Your account doesn't have MCP access yet. Ask your Adge admin to turn it on. |
| "No active Nexus account is linked to this sign-in" | There is no Adge account for that email. Sign in with the email Adge set up for you, or ask your Adge contact. |
| A tool or feature is missing | Your role doesn't include it. Ask your Adge admin. |
| The first answer says the data is still loading | Large reads can take 30 to 90 seconds the first time. Claude waits and asks again on its own. |
| Too many requests | Adge allows about 60 requests a minute per person. Wait a minute and try again. |
| The sign-in window doesn't open or fails | Allow pop-ups for claude.ai, and make sure your network can reach `nexus.adge.ai` and `mcp.adge.ai`. |

## Support and privacy

- Support: [info@adge.ai](mailto:info@adge.ai)
- Privacy policy: [adge.ai/Privacy-Policy](https://adge.ai/Privacy-Policy)
- Website: [adge.ai](https://adge.ai)

## About this repository

This repository holds the skills and vendor packages that ship with the Adge connector. The Adge plugin
for Claude is the [`plugin/`](plugin/) folder. The connector itself runs on Adge's servers; nothing here runs when you use it.

Maintainers: see [`MAINTAINING.md`](MAINTAINING.md).

## Licence

MIT. See [`LICENSE`](LICENSE).
