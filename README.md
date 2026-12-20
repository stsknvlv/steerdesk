# Steerdesk

A portfolio MVP for delivery leaders. Orbit Billing is a fixed, synthetic project snapshot. The demo runs locally without accounts, credentials, or paid API requests.

The default workspace shows six fictional Jira client projects and eight draft invoices. See DEMO.md for the walkthrough and proposed Jira updates. Orbit Billing is available at /?demo=orbit.

## Run locally

Use Node.js 22+ and npm. From the project directory:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000. On macOS or Linux, use npm in place of npm.cmd.

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd start
```

## Portfolio assistant

The assistant in the six-client portfolio is a local, rule-based engine. It does not call a language model. It recognises these question types in several wordings:

- What to check first, risks, flagged items or a status summary. Uses the same signals and order as Overview.
- Release readiness for Northwind (NA-4, NA-5, NA-6, NA-7). Approval stays unverified until an authoritative record exists.
- Invoice review. Northwind INV-2 shows the hour model and the field discrepancies; other clients use the Jira INV register only.
- The Atlas ERP and portal dependency. A shared invoice link is kept separate from a Jira blocking link.
- Overdue work, a specific issue (status, recorded due date and signal), and status lists.
- Unsupported topics such as budget, owners, client feedback, test results and recent changes. The answer names the missing source and the person to ask.

Each answer shows its sources and a next step. **Schedule a call** (in What to do today, Review first and next to an assistant follow-up) opens a prefilled 30-minute draft in Google Calendar or Outlook for the next working day at 10:00. The app has no calendar access; the manager adds participants and saves the event. Sources include Jira issues and pages of the Confluence space Steerdesk Delivery; the Sources section opens every page and issue inside the app. Run `npx tsx scripts/snapshot-confluence.ts` to refresh the offline copy of the space. A suggested follow-up can be saved as a manager note and appears in the project report. Notes stay in this browser.

## Manager tools

- **What to do today** (top of the portfolio Overview): money blocked, accepted work not invoiced, and one list of problems grouped by client, each with a ready message; each client has a call brief and a calendar draft.
- **AI Assistant** also answers questions about money, owners, call preparation, changes and status, and understands Russian phrasings. Rules only, no model calls; answers are in English.

Five sections prepare the recurring work of a delivery manager from the same Jira and Confluence sources. They only prepare text: nothing is sent to anyone or written back to Jira or Confluence.

- **Weekly status.** A draft per client: a red, amber or green rating with its reasons, late and upcoming work with owners, open decisions from the Confluence decision log, risks from the RAID table, billing and next steps. Copy or download all six as Markdown. **Changes since your last review** compares the current data with a state the manager marks as reviewed (kept in this browser) and lists status, due date, invoice, signal and decision changes. The Overview shows the count.
- **Call prep.** A brief for a client call: people from the client page, a 30-minute agenda built from pending decisions, late work and billing, the questions to ask, and the open "To do" actions from earlier meeting records. **Schedule with this agenda** opens a calendar draft with the brief as its description.
- **Follow-ups.** A message for each late item, invoice in review, missing PO and pending decision, addressed to the owner recorded in Jira or on the client page. Copy it, open an email draft or comment in Jira.
- **Billing → Budget and cash.** Contract limits per client (Northwind 50-hour cap, Cedar & Pine 20 included hours), how much the example period used, what the same pace means for the next period, drafts blocked by open questions, drafts waiting for Finance, and the accepted Bluebird milestone that is not invoiced. Contract terms mirror the X-1 billing rules issues; a test checks that the texts still agree. Projections repeat the recorded pace and are not a forecast of new work.
- **Data check.** Open issues without a due date, owner or acceptance criteria, statuses unchanged for 30 days, client pages that disagree with Jira, roles not assigned, and drafts still unsent after their payment date. **Proposed RAID updates** lists the rows to add to or review in each client's RAID table, ready to paste into Confluence.

Time check now also times these tasks: the weekly status for all clients, a call brief, finding money at risk, writing follow-ups and the data check.

## Time check

The Time check page (not in the menu; open `/?view=time-check`) times five manager tasks twice: by hand in Jira and Confluence, and with Steerdesk. The timer keeps running across sections. The page shows the averages, the time saved per run and per week (using your own weekly frequency), and the Reports section adds a "Measured time check" block with the method. Runs are stored in this browser only. The figures are a small trial on fictional data, not a forecast.

## Three-minute Orbit walkthrough

1. In Overview, open ORB-104 and follow the recorded dependency to ORB-105.
2. In AI Assistant, ask what blocks settlement, then ask when production goes live. Open the cited evidence and compare the two answer states.
3. In Process Analysis, inspect the review median and the age of ORB-106. The median uses completed visits. Open visits are listed separately.
4. Generate a Markdown report. Review it, record a manual baseline in minutes and finish the timing run. Business Impact shows both inputs and their difference.

## What is measured

- Completion is Done issues divided by the snapshot's included issues.
- Cycle time is elapsed calendar time from first In progress to final Done for issues Done at the snapshot. Missing starts are excluded.
- Time in status counts each completed visit, including repeated visits. The final open visit is excluded from the median and shown with its current age. Backlog is excluded from the bottleneck ranking, which requires three observed visits.
- Report timing starts when generation is requested and ends when the reviewer records completion. The baseline is user-entered and can be measured manually outside the app. Difference is baseline minus automated generation plus review elapsed time. Timing runs live in browser storage. The MVP makes no savings claim.

## Implementation and integration plan

The default assistant uses a small deterministic set of English question handlers. It shows missing evidence for unsupported questions. The report uses a deterministic template and computed metrics. The server alone can use credentials. The app currently displays synthetic data even when OpenAI is enabled.

1. **OpenAI sandbox.** If approved, copy .env.example to .env.local, set DELIVERYFLOW_ASSISTANT=openai, OPENAI_API_KEY and an OPENAI_MODEL that supports structured output. Restart the server. Questions and synthetic records are sent to the Responses API with storage disabled. API usage can incur charges. Use this option on a private local instance. Before enabling on a shared deployment, add authentication and quotas and evaluate citations and refusals.
2. **Atlassian pilot.** Agree on an isolated Cloud tenant and scoped work items. The server-only Jira and Confluence prototypes use GET calls, validate the tenant origin and reject redirects. Jira reads one issue and paginates its changelog. Confluence reads one page by ID. These adapters are prepared for integration and deliberately have no public routes or live data wiring. Next, use authorization appropriate to the tenant, add source ACLs, mappings from organization-specific statuses, approved issue and page discovery, ADF rendering and integration tests using approved fixtures. Handle throttling and report incomplete coverage explicitly. No Jira or Confluence writes are required.
3. **GitHub.** Add a read-only GitHub App for approved repositories, ingest pull request and review events, map them to issue IDs, and measure PR review time separately from Jira time in status.
4. **Pilot measurement.** Run paired manual and assisted reports with the same scope and acceptance criteria. Record elapsed time, accuracy and follow-up questions across multiple runs before estimating savings. Approve access and publishing separately.

References: [Next.js](https://nextjs.org/docs/app/getting-started/route-handlers) · [Jira Cloud](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/) · [Confluence Cloud](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/) · [OpenAI Responses API](https://platform.openai.com/docs/api-reference/responses/create)

## Live updates (real test messages)

The "Live updates" card previews the message a manager would get on a phone. When messenger variables are set on the server, it can also send one real test message to the developer's own account through `/api/notify`:

| Channel | Variables | Notes |
| --- | --- | --- |
| Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Bot token from @BotFather. |
| Slack | `SLACK_WEBHOOK_URL` | An incoming webhook. |
| WhatsApp | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TO` | Meta Cloud API test number; free text is delivered only inside the 24-hour window after the recipient writes to the test number. |
| Microsoft Teams | `TEAMS_WEBHOOK_URL` | A Teams "Workflows" webhook URL (Power Automate, "Post to a channel when a webhook request is received"). |
| Email | `RESEND_API_KEY`, `EMAIL_TO`, optional `EMAIL_FROM` | Resend API key; mail goes only to `EMAIL_TO`, the developer's own address. |

Channels without variables stay preview-only (Microsoft Teams and Email always do). Tokens stay on the server, requests must come from the same site, and sending is limited to 3 messages per visitor per 10 minutes and 40 per day. Covered by `tests/notify.test.ts`.
