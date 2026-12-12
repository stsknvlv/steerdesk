# Steerdesk manager workflows

The private Jira snapshot lets us exercise delivery decisions, invoice review and reporting without network access.

| Workflow | Acceptance criterion | Evidence gap |
| --- | --- | --- |
| Triage a portfolio | Distinguish overdue issues, recorded blocked status, invoice review and missing billing fields. Open the linked record and confirm the selected project scope. | Missing due dates do not imply that work is overdue. |
| Check release readiness | The Northwind response identifies the open deployment as distinct from an approved date. NA-6 is inspectable. | An owner still needs to confirm the date and release gates. |
| Review billing | INV-2 shows the register state and explains the difference between raw worklogs, de-duplicated time and time with agreed rates in the audited offline example. | Live Northwind refresh recalculates the modeled subtotal from Jira worklogs and the recorded T&M rules. A person resolves duplicates, unreadable or unrated worklogs, rounding ambiguity and PO or approval exceptions. |
| Check an ERP dependency | Atlas opens the cleanup, portal and validation evidence. The recorded dependencies remain questions until verified. | A possibly related ticket alone does not confirm a blocking dependency. |
| Prepare a delivery brief | A manager can save a review note from a portfolio signal or add an assistant follow-up for review, then generate a project-scoped cited report. | Notes are user decisions stored in the local browser. Jira and source evidence remain distinct. |
| Handle incomplete data | An unsuccessful Jira refresh retains the prior snapshot. Reports mark the workflow history as unsuitable for a cycle-time conclusion. | Verify real tenant credentials and a successful refresh before a live pilot. |

## Evidence to request for a pilot

- Approved launch decisions and scope in Confluence.
- Explicit Jira dependencies, releases and agreed due dates for a representative delivery flow.
- Contract and invoice approval records plus a supported worklog export for billing recalculation.
- At least two comparable elapsed-time trials including human fact-checking and corrections.

## Cases to run before the demo

- Offline portfolio to a Northwind due-date signal, open NA-6, record a next action, generate a report, and confirm the note remains local.
- Northwind invoice with a documented exception, an incomplete invoice fixture, and an Atlas question lacking a confirmed dependency.
- Changed status after a refresh, retained notes with their original issue link, and no invented date from conflicting or incomplete evidence.
- A credentials error with an offline fallback, and a successful refresh against the approved test tenant once local credentials are available.

## Confluence source coverage (superseded)

Steerdesk now reads the whole space [Steerdesk Delivery](https://stsknvlv.atlassian.net/wiki/spaces/SD): an overview, the Invoice review procedure, six client pages with decision logs and risks, and four decision records. The Sources section shows every page and Jira issue inside the app, so a viewer without Atlassian access can read them. Earlier text, kept for history: the approved prototype source was [Invoice Process Project: Overview](https://stsknvlv.atlassian.net/wiki/spaces/IAP/pages/393217/Invoice+Process+Project+Overview). Its billing procedure accompanies invoice evidence. A live Jira refresh also attempts a read-only refresh of this page. If unavailable, the Jira snapshot remains usable and the report marks the Confluence source unavailable. The searchable prototype space did not contain a Northwind release approval document. A fiscal guide and an indicative issue date establish no launch approval.

## Release readiness in Northwind

The Overview checklist displays deployment, dashboard, testing and access work with separate Jira statuses. A recorded due date is visible alongside, and release approval remains unverified because there is no authoritative approval record. The manager can record a proposed decision in the browser; the report includes its source and repeats the same gate status data. Use an approved, authoritative release record to validate any future confirmed release state.

## Northwind billing reconciliation

The live snapshot reads Northwind worklogs with Jira GET requests and models the single September draft, INV-2. Exact matches of task, timestamp, duration and demo worklog description are treated as potential duplicates. The model excludes that duplicate group from the proposed subtotal and retains the hours removed for human review. The worklog description supplies the fictional role. A missing rate or a duration needing an unspecified rounding treatment stays unpriced. The calculated subtotal is compared with the register total, and can differ when Jira changes. Failure to read optional worklogs keeps the rest of the portfolio available and marks reconciliation unavailable. Billing remains a draft that requires human approval.

## Atlas dependency review

The Atlas overview reads issue link direction and link type. It distinguishes an incoming Blocks link from an outgoing Blocks link, a Relates link, and unavailable link data. The observed ERP cleanup and portal records both relate to INV-9; that billing relationship does not establish a delivery gate. A user can save the question for the Product Owner and export the linked decision in the Atlas brief. Automated tests cover actual blocker direction and missing link data without adding artificial Jira transitions.
