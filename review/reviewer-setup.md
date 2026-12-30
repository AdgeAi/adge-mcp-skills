# Adge: setup for Microsoft reviewers

How to test the Adge MCP server (`https://mcp.adge.ai/mcp`) in Copilot Studio. The same accounts and cases serve
other vendor reviews. The cases are in [`review-cases.json`](review-cases.json).

## Accounts

All three sign in with an email and a password on the Adge sign-in page. None has a multi-factor step, and none
needs anyone at Adge to act during the test. The emails and passwords are in the submission notes in Partner
Center. They are never stored in this repository.

| Account | Role in the reviewer organisation | What it can do through Copilot |
|---|---|---|
| `admin` | Admin, with MCP access | Every listed tool, reads and writes |
| `member` | Member, with MCP access | Every listed read tool. No write tool appears in its tool list |
| `no-mcp-access` | Member, without MCP access | Nothing. Sign-in stops with a message that the role does not allow external chat clients |

All three belong to one reviewer organisation and to no other. The organisation holds competitor data only: the
public ads of telecom brands in ten markets, collected from public ad libraries. UK telecom has the most data, with
brands such as EE, Sky UK, O2 and Vodafone UK. The organisation has no brand of its own and no connected ad
accounts, so questions about "our" performance or "our" audiences have nothing to read. The review cases name a
brand instead.

## Connect

1. In Copilot Studio, open an agent and add the AdgeAI connector.
2. When Copilot asks you to sign in, use one of the accounts above.
3. Ask one of the prompts in `review-cases.json`.

## What to expect

- Questions about ad performance run a data query that often takes 30 to 90 seconds. The first answer can be a
  pending result. Copilot then calls the tool again and answers.
- A question that does not name an ad platform gets a question back: which platform to use.
- Every write first returns a preview and changes nothing. The write happens only after the user says yes.
- Deleting a script is soft. The restore tool brings it back with every version.
- Saving a script runs an AI import that splits it into parts, so it can take a few seconds.
- Writes reach only the reviewer organisation. Nothing the accounts do touches other customers.

## Empty or refused answers that are correct here

Because the reviewer organisation has no brand of its own, these answers are expected and are not faults:

- Brand performance answers that the organisation has no connected ad accounts.
- List personas returns an empty list. Competitor personas (`nexus_get_competitor_personas`) does return data.
- Meta reach is refused as not configured.
- Brand Brain returns every field empty, reported as not in the Brain yet. Scripts written here therefore follow
  no brand rules.
- List net new ideas is empty, and start a net new run has nothing to run on.
- List and download delivered order files are empty: the organisation has no marketplace orders.

## Tools that are not listed

The listing carries 30 tools. The two bot tools are left out because a bot belongs to the user who registered it,
not to an organisation: `pack.json` → `copilot.excludedTools` gives each reason.

## Running the cases ourselves

Before each submission, run every case with the account it names, in Copilot Studio. Set each case's `status` to
`pass` or `fail` and write what happened in `result`, then set the file's `status` to `run`. The build refuses a
case that has a status but no result. Microsoft says this evidence is optional and speeds up the review.
