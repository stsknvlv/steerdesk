# Steerdesk | Video for Andrey (about 3.5 minutes)

Built on the Pyramid Principle: the answer comes first, then three supporting points, and how it was built comes last. The figures come from DEMO.md, "Estimated time saved". Always call them an estimate.

## Before recording

- Open https://steerdesk-demo.vercel.app in a normal Chrome window at 1080p, browser zoom 100–110%.
- Keep one extra tab with Jira open on INV-2, for the "by hand" contrast in scene 3.
- Close notifications. Record with Win + Shift + R or OBS. Speak slowly; one take per scene is fine, cut them together later.

## Script

| Time | On screen | Say |
| --- | --- | --- |
| 0:00–0:20 | Overview, "What to do today" at the top | "This is Steerdesk. It saves a delivery manager about an hour a week, by a cautious estimate. It reads Jira and Confluence across all clients and tells you what to do today, with the source for every line." |
| 0:20–0:35 | Same screen, point at the three points as you name them | "Three things make that happen: it finds the problems for you, it checks them against the sources, and it hands you ready messages, call briefs and reports." |
| 0:35–1:15 | Point at "Money blocked" and "Accepted not invoiced", then scroll the client list | "Point one: what needs action. Right now $27,015 is blocked in three draft invoices, and an $18,000 Bluebird milestone was accepted in September and still isn't invoiced, because the client never sent a PO. By hand, collecting this across six clients takes about fifteen minutes. Here it's the first thing you see. Below, every client with a problem, urgent ones first, each with the fix." |
| 1:15–2:00 | Billing → INV-2. Then briefly switch to the Jira tab with INV-2 | "Point two: it checks, so you don't have to. INV-2, the Northwind invoice, looks ready. Steerdesk finds three conflicts between the description and the fields: the approval status, the hours cap and the PO. And it says who has to confirm them. In Jira you'd have to compare the text with the fields line by line and then look up the review procedure in Confluence." |
| 2:00–2:20 | AI Assistant: ask "Is Northwind ready to launch?", click a source link | "You can also just ask. Is Northwind ready to launch? No: deployment is still in backlog and no go-live date was approved. Every answer links to the Jira issue or Confluence page it came from." |
| 2:20–3:00 | Call prep → Bluebird. Then click Email on one row in "What to do today", and show the Schedule call menu | "Point three: ready outputs. A call with Bluebird in thirty minutes: agenda, timings and questions to ask are already here. Follow-up emails come drafted from the same facts, and a call is one click into Google or Outlook. The weekly status for all six clients is drafted too, which is the biggest single saving." |
| 3:00–3:20 | Time check: the estimate with the bars | "About the number: I estimated it from how much a manager would have to read by hand here, about 1,600 words of Confluence and 43 Jira items, at normal reading speed. About an hour a week across five routine tasks, counted cautiously. Slow pages and missed details aren't counted, so it's on the low side." |
| 3:20–3:40 | Sources section | "How it's built: Next.js, read-only access to Jira and Confluence. The assistant is Claude, through the Anthropic API, and it only prepares drafts: nothing is sent or changed without a click. If the API is unavailable, local rules answer instead. The clients and figures here are fictional." |
| 3:40–3:50 | Back to Overview | "[Your ask, for example: I'd like to try this on a real portfolio, or I'd value 15 minutes of your feedback.]" |

## Notes

- Keep the opening sentence word for word. The number comes first, then what the tool does.
- Do not start with Jira setup, connectors or how the data was created. That part goes at the end or is cut.
- If the video runs long, cut the AI Assistant scene (2:00–2:20) first.
- Replace the bracketed ask in the last scene with your own words.
