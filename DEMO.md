# Steerdesk | First walkthrough

Start with the six-client Jira portfolio. The local snapshot contains 35 issue summaries and 53 recorded status transitions. Billing displays the eight September drafts from the separate INV register. The portfolio runs locally without credentials or remote AI calls. The original standalone demo remains available at /?demo=orbit.

1. On the portfolio, read **What to do today**. It shows the blocked money and then every client with a problem: those that need action now come first, each problem has its source and a ready message, and each client has a call brief and a calendar draft. The project cards below use the same signals. The label in the top bar says whether you see the saved snapshot or data refreshed from Jira.
2. Choose **Northwind Analytics**. In AI Assistant, use the suggested prompts: **What should I check first?**, **Is the project ready to launch?**, **What is wrong with the invoice?** and **What is overdue?**. The release answer separates the open deployment task (NA-6) from the missing approval. The invoice answer compares 54 raw hours, 46 after removing the duplicate and 42 with agreed rates, and shows both sides of the three field discrepancies. Select **Review suggested follow-up** and save the note.
3. Choose **Atlas Manufacturing Co**. Ask **Is the portal waiting for ERP cleanup?**. Compare AMC-2, AMC-3 and AMC-4. The shared link to INV-9 is not a blocking link, so the assistant asks the Product Owner to confirm the dependency.
4. Open **Sources**. Show that every Confluence page and Jira issue opens inside the app, with the time it was read. Open the Northwind go/no-go notes: the decision record explains why approval is still unverified.
5. Open **Data check** and show what is missing in Jira and in the RAID logs.
6. Open **Weekly status**, open one client's draft with the manager notes, then copy or download the Markdown.

7. Open **Weekly status**. Six drafts with a rating and the reasons for it; open Bluebird, copy the Markdown. Mark the current state as reviewed; after a Jira refresh the panel lists what changed.
8. Open **Billing**. Budget and cash shows $27,015 blocked by open questions, the $18,000 Bluebird milestone accepted on 2026-09-16 and still not invoiced, and Cedar & Pine overage of about $850 a month at the current pace.
9. Open **Call prep** for Northwind and **Follow-ups**: the agenda, the questions and a message to Priya Nair about NA-6 are ready to copy. Finish with **Data check** and the proposed RAID rows for Atlas and Helios.

Other wordings of the same questions reach the same answers, for example "Are we ready to go live?", "What is left before release?", "Are the hours right?", "Does the portal depend on the ERP work?" or "Why is NA-7 flagged?". Questions about budgets, owners, client feedback, test results or recent changes return the missing source and a question for the right person.

## Jira description updates applied

| Issue | Accountable role in the scenario | Acceptance evidence and dependencies to confirm |
| --- | --- | --- |
| NA-3 Ingestion | Data Engineering Lead | An agreed source-to-target reconciliation, repeatable loads and a test record for rejected rows. Link the design and downstream QA. |
| NA-4 Dashboard | Analytics Lead | Business owner approves report totals and role-based visibility. Link the ingestion and permissions tasks after confirming the dependency. |
| NA-5 Testing | QA Lead | Regression and data reconciliation results are recorded. Open issues have an explicit release decision. |
| NA-6 Deployment | Release Manager | Client or product sign-off, QA evidence, a revised approved date, a rollback owner and a post-launch check. Confirm which of NA-4, NA-5 and NA-7 are blocking gates. |
| INV-2 Invoice review | Project Manager and Finance | Document 54 raw, 46 after de-duplication and 42 with contracted rates. Retain the missing rate and missing PO as outstanding decisions. |
| AMC-2 ERP cleanup | Data Steward | Name the master-data entity, list merge rules and exceptions, reconcile references to open transactions, and record business sign-off. Link AMC-5 handover. |
| AMC-3 Supplier portal | Product Owner | Supplier sees only invoices and statuses for authorized accounts. Validate duplicate submission, rejected files and ERP synchronization. Confirm whether AMC-2 and AMC-4 block acceptance. |
| AMC-4 Validation | QA Lead and Portal Engineer | Define valid file and invoice fields, duplicates, rejected files and errors visible to suppliers. Attach passing and failing examples. |

The eight Jira descriptions contain these criteria and the local evidence panels show the updated records. Issue statuses, assignees, due dates and invoice totals retain their source values. Workspace histories and invoice totals are demo records.

## Optional Jira refresh on this PC

Copy .env.example to .env.local, set DELIVERYFLOW_JIRA_REFRESH=local and enter the Jira account email and API token in that file. Keep credentials outside Git. Bind the server to this computer with npm.cmd run dev -- --hostname 127.0.0.1 and open http://127.0.0.1:3000. The app uses Jira Cloud GET requests for the six client projects and the INV-1 invoice register. The refresh also reads Northwind worklogs to model INV-2. Other draft totals are read from the register. This is a read-only refresh. A failed or incomplete refresh preserves the preceding snapshot. The refreshed data is held in the current page until it reloads. Keep the offline demo selected for a shared or published deployment.

## First walkthrough (Kostya) (3–5 minutes)

- 0:00–0:45: Open the six-client portfolio and show the snapshot timestamp. Demonstrate Refresh from Jira only on the local app, after checking the credentials and fallback.
- 0:45–2:00: Open Northwind from the project cards, ask whether the project is ready to launch and open NA-6. Explain the missing approval. Then open INV-2 and trace the 54/46/42-hour distinction in the original offline scenario.
- 2:00–3:00: Generate the Northwind brief, show source links and the saved manager decision. Say which questions still need the project owner.
- 3:00–4:00: If time permits, show the Atlas dependency question and how Steerdesk handles inconclusive evidence.

The offline demo includes the audited Northwind invoice discrepancies. The Jira and Confluence refresh verifies current values and recalculates the Northwind subtotal. Keep both passes separate when describing the source of the numbers.

## Estimated time saved (an estimate, not a measurement)

Estimated on 2026-12-10 from the volume of data a manager would read by hand in this demo: the Confluence pages (about 1,600 words of client pages, plus the invoice procedure and the go/no-go notes) and 35 issues plus 8 INV drafts in Jira. Assumptions: about 10–15 s to find and open one issue or page, careful reading at about 150 words a minute, skimming at about 250. Writing the answer is excluded because it is the same either way. Frequencies come from `perWeek` in lib/time-check.ts.

| Task | By hand | With Steerdesk | Per week | Saved per week |
| --- | --- | --- | --- | --- |
| Check whether INV-2 can be sent | ~4 min (3–6) | ~0.5 min | 2 | ~7 min |
| Check whether the Northwind launch is approved | ~5.5 min (4–7) | ~0.7 min | 1 | ~5 min |
| Find money at risk across all clients | ~15 min (12–20) | ~1.5 min | 1 | ~13 min |
| Prepare for a client call with Bluebird | ~6.5 min (5–10) | ~1 min | 3 | ~16 min |
| **Four tasks** | | | | **~40 min** |

The weekly status for all six clients is estimated cautiously: about 20–25 minutes by hand for a manager who knows the projects, against about 5 minutes to review the draft. With it, the estimate is about 1 hour a week per manager: about 1.2 hours by hand against about 11 minutes with Steerdesk. The same figures are on the Time check screen. The four-task figures above may still be generous, because a manager remembers part of the data and task frequencies are assumptions. Always present these figures as an estimate.
