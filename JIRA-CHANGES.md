# Jira and Confluence change log

Changes made by Claude on the test site stsknvlv.atlassian.net. Each entry lists what changed and why.

## 2026-12-02 · Project renamed to Steerdesk

- Issues: NA-3, NA-4, NA-5, NA-6, INV-2, AMC-2, AMC-3, AMC-4.
- Change: the description heading "DeliveryFlow review criteria" was renamed to "Steerdesk review criteria". The rest of each description was written back unchanged.
- Why: the project is now called Steerdesk. The offline snapshot in `lib/reviewed-evidence.ts` uses the same heading, so live and offline data stay identical.
- Not changed: statuses, due dates, links, invoice fields, worklogs and transitions. The INV-2 field discrepancies remain as before.

## 2026-12-02 · New Confluence space "Steerdesk Delivery" (key SD)

- Created the space and 12 pages: space overview (15204461), Invoice review procedure (15269889), six client pages (Atlas 15335425, Bluebird 15368193, Cedar & Pine 15400961, Helios 15400980, Northwind 15302657, Summit 15204547) and four records: Northwind release go/no-go notes (15433730), Supplier portal acceptance criteria (15466497), Bluebird M2 acceptance record (15368212), Summit go-live decision (15499265).
- Content is fictional and follows the Jira data: billing rules from each X-1 issue, issue statuses, due dates and fictional owners. Decisions are deliberately mixed: decided (Bluebird M2 acceptance, Cedar & Pine overage), conditional (Summit go-live depends on UAT), open (Northwind go-live date, Atlas prerequisites) and missing (Helios weekend approval).
- Why: Steerdesk cites decisions and procedures from Confluence. The app now reads this whole space and no longer uses the old Invoice Process Project space.
- The old space "Invoice Process Project" (IAP) was archived on 2026-12-02 through Space settings in the browser (the connector had no permission). It is hidden from navigation and search, is not used by the app, and can be restored from Space settings → Archive space → Restore space.
- Offline copy: `npx tsx scripts/snapshot-confluence.ts` regenerates `lib/confluence-snapshot.ts` from the live space.

## 2026-12-02 · Review criteria for every client

- Issues: BL-4, BL-5, BL-6, CPRG-4, CPRG-5, CPRG-6, HES-2, HES-4, HES-5, SFG-4, SFG-5, SFG-6, NA-7, AMC-5 and invoices INV-3 to INV-9.
- Change: each description keeps its original text and gains a "Steerdesk review criteria" section: the accountable role and three concrete checks or next steps. Invoice criteria were checked against each client's billing rules (for example, Summit weekly totals against SFG-1 rates).
- Why: all six clients now have worked-out scenarios, not only Northwind and Atlas. The checks match the Confluence decision logs (Bluebird M2 acceptance and missing PO, Cedar & Pine overage, Helios weekend approval and 49% drop, Summit conditional go-live).
- Not changed: statuses, due dates, links, invoice fields, amounts and worklogs.
- Offline copy: `npx tsx scripts/snapshot-jira-descriptions.ts` regenerated `lib/reviewed-evidence.ts` (43 descriptions, 29 with review criteria).

## 2026-12-02 · Due dates for a realistic portfolio

- Moved due dates into the coming weeks: NA-7 → 2026-12-11, BL-6 → 2026-12-14, HES-5 → 2026-12-18, AMC-5 → 2026-12-09, CPRG-5 → 2026-12-04, CPRG-6 → 2026-12-10, SFG-6 → 2026-12-04.
- Kept overdue on purpose (each one carries a scenario): NA-6 (Northwind launch), BL-5 (Bluebird UAT), HES-4 (Helios alert thresholds), AMC-4 (Atlas upload validation), SFG-5 (Summit UAT fixes).
- Why: every open issue was overdue, so all six cards were red. Now the board reads at a glance: Northwind urgent, Bluebird and Helios higher priority, Atlas and Summit one item each, Cedar & Pine calm.
- Confluence: the Bluebird page risk text now says only BL-5 is past its due date.
- Offline copies regenerated (`lib/reviewed-evidence.ts`, `lib/confluence-snapshot.ts`) and the offline due dates in `lib/manager-signals.ts` updated.

## 2026-12-10 · Jira and Steerdesk reconciled

- Checked: all 43 client issues (titles, statuses, due dates, descriptions) and the eight September drafts INV-2 to INV-9 (amounts, invoice status, the INV-2 approval, cap and PO fields) against the Steerdesk offline snapshot. All of them matched.
- Changed in Jira: AMC-1, BL-1, CPRG-1, HES-1, NA-1 and SFG-1 renamed from "Billing rules" to "Billing rules (contract reference)". Status Done, descriptions and labels are unchanged.
- Why: Steerdesk cites these records as the source of contract rules (rates, caps, "PO required"), and a Done record next to an open problem looked like a contradiction during a demo.
- Changed in Steerdesk: status names now match Jira ("To Do" instead of "Backlog", "In Progress" instead of "In progress"); the six titles in `lib/jira-snapshot.ts` and `lib/reviewed-evidence.ts` follow the rename; the source panel explains what a contract reference record is.
