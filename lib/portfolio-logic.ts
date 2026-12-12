import { atlasDependencies } from "./atlas-dependencies";
import { billingSummary } from "./northwind-billing";
import { invoiceConflicts } from "./invoice-conflicts";
import { reviewedEvidence } from "./reviewed-evidence";
import { analyze } from "./metrics";
import { jiraSnapshot, jiraProjects, jiraIssues } from "./jira-snapshot";
import { status } from "./project";
import type { LiveSnapshot } from "./live-snapshot";
import { BILLING_GUIDE, billingGuide, billingGuideContext, releaseAssessment, releaseReadiness } from "./decision-evidence";
import type { Answer } from "./delivery";
import { managerSignals, publishedDueDates, type Signal } from "./manager-signals";
import { projectPriority } from "./portfolio-priority";
import type { InvoiceRow } from "./live-snapshot";
import { classifyIntent, issueIds, matchUnsupported, normalize, statusListStage } from "./assistant-intents";
import { PORTAL_CRITERIA_PAGE_ID, RELEASE_NOTES_PAGE_ID, docId, docsForScope, type DocPage } from "./confluence";
import { confluenceSnapshot, confluenceSnapshotAt } from "./confluence-snapshot";

// Confluence pages from the refresh, or the offline copy. An unavailable space during a refresh yields none.
export const portfolioDocs = (live?: LiveSnapshot): DocPage[] => live ? live.docs ?? [] : confluenceSnapshot;
export const portfolioDocsAt = (live?: LiveSnapshot) => live ? (live.docs ? live.at : null) : confluenceSnapshotAt;
const docAvailable = (live: LiveSnapshot | undefined, pageId: string) => portfolioDocs(live).some(doc => doc.id === pageId && doc.body);

// These three Jira field values were observed when auditing the offline demo invoice.
const offlineInvoiceConflicts = {
  "INV-2": invoiceConflicts(reviewedEvidence["INV-2"].description, "Needs Review", {
    approval: "Ready for Approval", cap: 60, po: "PO-NA-2026-09",
  }),
};
export function portfolioInvoiceConflicts(live?: LiveSnapshot): Record<string, string[]> {
  return live ? live.conflicts ?? {} : offlineInvoiceConflicts;
}

export const healthyDemoProject = "SFG";
const demoTickets = jiraIssues.map(ticket => ticket.id.startsWith(healthyDemoProject + "-") && status(ticket) !== "Done"
  ? { ...ticket, history: [...ticket.history, { status: "Done" as const, at: jiraSnapshot }] } : ticket);

export const scopes = ["all", ...Object.keys(jiraProjects)];
export function scopeFor(value: string | null) {
  return value && Object.hasOwn(jiraProjects, value) ? value : "all";
}
export function portfolio(scope: string, live?: LiveSnapshot) {
  const name = jiraProjects[scope] ?? "Client portfolio";
  const tickets = (live?.tickets ?? demoTickets).filter(ticket => scope === "all" || ticket.id.startsWith(scope + "-"));
  return { name, tickets, metrics: analyze(tickets, live?.at ?? jiraSnapshot) };
}

// Draft invoices for the offline snapshot. The refreshed snapshot supplies its own rows.
export const offlineInvoices: InvoiceRow[] = [
  ["INV-2", "NA", 3970, "Conflicting fields · Review required"], ["INV-3", "BL", 18000, "Needs review"],
  ["INV-4", "CPRG", 12850, "Ready to approve"], ["INV-5", "HES", 5045, "Needs review"],
  ["INV-6", "SFG", 1810, "Ready to approve"], ["INV-7", "SFG", 1310, "Ready to approve"],
  ["INV-8", "SFG", 1050, "Ready to approve"], ["INV-9", "AMC", 3135, "Ready to approve"],
];
export const portfolioInvoices = (live?: LiveSnapshot): InvoiceRow[] => live?.invoices ?? offlineInvoices;
export const portfolioDueDates = (live?: LiveSnapshot): Record<string, string | null> =>
  live ? Object.fromEntries(Object.entries(live.evidence).map(([key, record]) => [key, record.due])) : publishedDueDates;

// Overview and the assistant both read signals from here, so the two always agree.
const priorityGroups: Record<Signal["category"], number> = {
  Blocked: 0, "Billing data gap": 0, Overdue: 1, "Billing review": 2, "Release review": 3, "Dependency review": 3,
};
// Projects in the order the Overview cards use for "Needs attention".
export function portfolioProjects(live?: LiveSnapshot, signals = rawSignals("all", live)) {
  return projectPriority(Object.entries(jiraProjects).map(([key, name]) => {
    const { metrics } = portfolio(key, live);
    return { key, name, done: metrics.done, total: metrics.total };
  }), signals, "attention");
}
function rawSignals(scope: string, live?: LiveSnapshot): Signal[] {
  const { tickets } = portfolio(scope, live);
  const invoices = portfolioInvoices(live).filter(row => scope === "all" || row[1] === scope);
  return managerSignals(tickets, invoices, portfolioDueDates(live), live?.at ?? jiraSnapshot);
}
// Signals follow the project card order, then the category priority within a project.
export function portfolioSignals(scope: string, live?: LiveSnapshot): Signal[] {
  const signals = rawSignals(scope, live);
  const rank = scope === "all" ? portfolioProjects(live, signals).map(project => project.key) : [];
  const projectRank = (signal: Signal) => rank.includes(signal.project) ? rank.indexOf(signal.project) : rank.length;
  return signals.map((signal, index) => ({ signal, index }))
    .sort((a, b) => projectRank(a.signal) - projectRank(b.signal) || priorityGroups[a.signal.category] - priorityGroups[b.signal.category] || a.index - b.index)
    .map(item => item.signal);
}

// Decision signals shared by the Overview panels and the assistant, so a saved note keeps one category.
export function releaseSignal(live?: LiveSnapshot): Signal | undefined {
  const release = releaseReadiness(live);
  const deployment = release.rows.find(row => row.key === "NA-6" && row.issueStatus !== null);
  return deployment && { id: deployment.key, project: "NA", category: "Release review", title: deployment.name, message: release.decision };
}
export function dependencySignal(live?: LiveSnapshot): Signal | undefined {
  const atlas = atlasDependencies(live);
  const portal = atlas.rows.find(row => row.key === "AMC-3" && row.status !== null);
  return portal && { id: portal.key, project: "AMC", category: "Dependency review", title: portal.title, message: atlas.state };
}
export type PortfolioAnswer = Answer & { signal?: Signal };

export const portfolioPrompts = ["What should I check first?", "Which issues are in progress?", "Where does work spend the most time?"];
export function portfolioPromptsFor(scope: string): string[] {
  const first = "What should I check first?";
  if (scope === "NA") return [first, "Is the project ready to launch?", "What is wrong with the invoice?", "What is overdue?"];
  if (scope === "AMC") return [first, "Is the portal waiting for ERP cleanup?", "What is overdue?", "Which issues are in progress?"];
  if (scope === "all") return [first, "Is Northwind ready to launch?", "Which draft invoices need review?", "What is overdue?"];
  return [first, "What is overdue?", "Which issues are in progress?", "Which draft invoices need review?"];
}

const clientNames: Record<string, string> = { northwind: "NA", atlas: "AMC", bluebird: "BL", cedar: "CPRG", helios: "HES", summit: "SFG" };
function mentionedClient(q: string): string | undefined {
  for (const [word, key] of Object.entries(clientNames)) if (new RegExp("\\b" + word + "\\b").test(q)) return key;
  return Object.keys(jiraProjects).find(key => key.length >= 3 && new RegExp("\\b" + key.toLowerCase() + "\\b").test(q));
}

export const nextStep: Record<Signal["category"], string> = {
  Blocked: "Ask the owner what is needed to unblock this issue and record the answer.",
  Overdue: "Confirm the current plan and an agreed date with the owner.",
  "Billing review": "Ask Finance to confirm the approval state before the draft proceeds.",
  "Billing data gap": "Ask Finance to confirm the source values before approving this draft.",
  "Release review": "Ask the Release Manager to confirm the approved date and gates.",
  "Dependency review": "Ask the Product Owner whether this dependency is required.",
};

function northwindInvoice(engine: string, live?: LiveSnapshot): Answer {
  const guideIds = billingGuide(live) ? [BILLING_GUIDE.id] : [];
  if (live) {
    const invoice = live.invoices.find(row => row[0] === "INV-2");
    const conflicts = live.conflicts?.["INV-2"] ?? [];
    if (conflicts.length) return { engine, insufficient: true, ids: ["INV-2", "NA-1", ...guideIds], text: "Invoice approval is unverified. " + conflicts.join(" ") + (live.northwindBilling ? " " + billingSummary(live.northwindBilling) : ""),
      followUp: "Can Finance confirm the authoritative approval state, cap, and purchase order before approval?" };
    if (live.northwindBilling) return { engine, insufficient: false, ids: [...live.northwindBilling.ids, ...guideIds], text: billingSummary(live.northwindBilling) + " " + billingGuideContext(live),
      followUp: "Can Finance confirm the potential duplicate and resolve the open billing items before approval?" };
    return { engine, insufficient: true, ids: invoice ? [invoice[0], ...guideIds] : guideIds, text: invoice
      ? "The refreshed register lists this draft as " + invoice[3] + ". The source data was insufficient to recalculate this draft. " + billingGuideContext(live)
      : "The refreshed billing register does not contain INV-2." };
  }
  return { engine, insufficient: true, ids: ["INV-2", "NA-1", "NA-3", "NA-5", ...guideIds],
    text: "Northwind logged 54 hours raw, 46 after removing an 8-hour duplicate, and 42 with agreed rates. Four DevOps hours lack a rate. Approval is unverified. " + portfolioInvoiceConflicts()["INV-2"].join(" ") + " " + billingGuideContext(),
    followUp: "Can Finance confirm the authoritative approval state, cap, and purchase order before approval?" };
}

const needsReview = (row: InvoiceRow) => row[2] === null || !row[1] || !row[3] || /needs review|conflict|review required|unavailable/i.test(row[3]);

function invoiceAnswer(scope: string, target: string, engine: string, live?: LiveSnapshot): Answer {
  if (target === "NA") return northwindInvoice(engine, live);
  const rows = portfolioInvoices(live).filter(row => target === "all" || row[1] === target);
  if (!rows.length) return { engine, insufficient: true, ids: [], text: "The invoice register has no draft for this client in the selected snapshot.",
    followUp: "Can Finance confirm whether a draft invoice exists for this client?" };
  const flagged = rows.filter(needsReview);
  const label = (row: InvoiceRow) => row[0] + (jiraProjects[row[1]] ? " (" + jiraProjects[row[1]] + ")" : "");
  const guideIds = billingGuide(live) ? [BILLING_GUIDE.id] : [];
  if (target === "all") {
    const northwind = flagged.some(row => row[0] === "INV-2") ? " " + northwindInvoice(engine, live).text : "";
    return { engine, insufficient: flagged.length > 0, ids: [...flagged.map(row => row[0]), ...(flagged.length ? guideIds : [])],
      text: flagged.length ? flagged.length + " of " + rows.length + " draft invoices need review: " + flagged.map(label).join(", ") + "." + northwind
        : "None of the " + rows.length + " draft invoices is flagged in the register. A person still approves each draft.",
      followUp: flagged.length ? "Can Finance confirm the approval state of the flagged drafts?" : undefined };
  }
  const detail = rows.map(row => row[0] + " · " + (row[2] === null ? "amount unavailable" : "USD " + row[2].toLocaleString("en-US")) + " · " + row[3]).join("; ");
  return { engine, insufficient: flagged.length > 0, ids: [...rows.map(row => row[0]), ...guideIds],
    text: detail + ". The amount comes from the Jira register. A separate recalculation from worklogs is not available for this client.",
    followUp: flagged.length ? "Can Finance confirm the approval state and the amount before approval?" : undefined };
}

function reviewFirstAnswer(scope: string, engine: string, live?: LiveSnapshot): PortfolioAnswer {
  const signals = portfolioSignals(scope, live);
  const demo = !live && (scope === healthyDemoProject);
  if (!signals.length) return { engine, insufficient: false, ids: [], text: demo
    ? "Summit is the demo scenario: all tasks are complete and no signals are recorded. This is offline example data, not the Jira status."
    : "No attention signals are recorded in this snapshot scope. That does not confirm the work is on track: approvals, agreed dates and dependencies are mostly not in the imported fields." };
  if (scope === "all") {
    const ranked = portfolioProjects(live, signals).filter(project => project.attention > 0);
    const top = ranked[0];
    const own = signals.filter(signal => signal.project === top.key);
    return { engine, insufficient: false, ids: own.slice(0, 3).map(signal => signal.id),
      text: "Start with " + top.name + ": " + own[0].category + " · " + own[0].id + ". " + own[0].message +
        (ranked.length > 1 ? " Also needing review: " + ranked.slice(1).map(project => project.name + " (" + project.attention + ")").join(", ") + "." : ""),
      followUp: nextStep[own[0].category], signal: own[0] };
  }
  const [first, ...rest] = signals;
  return { engine, insufficient: false, ids: signals.slice(0, 3).map(signal => signal.id),
    text: "Review first: " + (first.title.includes(first.id) ? first.title : first.title + " (" + first.id + ")") + " · " + first.category + ". " + first.message +
      (rest.length ? " Also flagged: " + rest.slice(0, 2).map(signal => signal.id + " · " + signal.category).join("; ") + (rest.length > 2 ? " and " + (rest.length - 2) + " more" : "") + "." : ""),
    followUp: nextStep[first.category], signal: first };
}

function overdueAnswer(scope: string, name: string, engine: string, live?: LiveSnapshot): PortfolioAnswer {
  const overdue = portfolioSignals(scope, live).filter(signal => signal.category === "Overdue");
  const dueDates = portfolioDueDates(live);
  if (!overdue.length) return { engine, insufficient: true, ids: [],
    text: "No open issue in " + name + " has a recorded due date that has passed. Most issues have no Jira due date, so this does not confirm the plan is on time.",
    followUp: "Can the project owner confirm the current agreed dates?" };
  return { engine, insufficient: false, ids: overdue.map(signal => signal.id),
    text: overdue.length + " open " + (overdue.length === 1 ? "issue has" : "issues have") + " a recorded due date that has passed: " +
      overdue.map(signal => signal.id + " " + signal.title + " (due " + dueDates[signal.id] + ")").join("; ") + ". A Jira due date is not an agreed plan; confirm the current dates with the owners.",
    followUp: nextStep.Overdue, signal: overdue[0] };
}

function ticketAnswer(ids: string[], scope: string, name: string, engine: string, live?: LiveSnapshot): PortfolioAnswer {
  const all = portfolio("all", live).tickets;
  const dueDates = portfolioDueDates(live);
  const signals = portfolioSignals("all", live);
  const found = ids.flatMap(id => all.filter(item => item.id === id));
  const outside = found.filter(ticket => scope !== "all" && !ticket.id.startsWith(scope + "-"));
  if (outside.length) return { engine, insufficient: true, ids: [],
    text: outside.map(ticket => ticket.id).join(", ") + " is not in the selected scope (" + name + "). Select " + (jiraProjects[outside[0].id.split("-")[0]] ?? "the owning project") + " to see it with its sources." };
  if (!found.length) return { engine, insufficient: true, ids: [], text: ids.join(", ") + " is not in the selected scope (" + name + ").",
    followUp: "Check the issue key, select the project that owns it, or open it in Jira." };
  const flagged = found.flatMap(ticket => signals.filter(signal => signal.id === ticket.id));
  const text = found.map(ticket => {
    const own = signals.filter(signal => signal.id === ticket.id);
    return ticket.id + " " + ticket.title + " · " + status(ticket) + "." +
      (dueDates[ticket.id] ? " Recorded Jira due date: " + dueDates[ticket.id] + "." : " No due date is recorded in Jira.") +
      (own.length ? " " + own.map(signal => signal.category + ": " + signal.message).join(" ") : " No attention signal is recorded for this issue.");
  }).join(" ");
  return { engine, insufficient: false, ids: found.map(ticket => ticket.id), text,
    followUp: flagged.length ? nextStep[flagged[0].category] : undefined, signal: flagged[0] };
}

export function portfolioAnswer(scope: string, question: string, live?: LiveSnapshot): PortfolioAnswer {
  const { name, tickets } = portfolio(scope, live);
  const engine = live ? "Local engine · refreshed Jira snapshot" : "Local engine · Jira snapshot";
  const q = normalize(question);
  const mentioned = mentionedClient(q);
  const intent = classifyIntent(question, scope);
  const wrongScope = (what: string, home: string): PortfolioAnswer => ({ engine, insufficient: true, ids: [],
    text: what + " is available for " + jiraProjects[home] + " only. Select that project to ask it with its sources." });

  if (mentioned && scope !== "all" && mentioned !== scope && intent !== "unknown") {
    return { engine, insufficient: true, ids: [], text: "This question is about " + jiraProjects[mentioned] + ", but " + name + " is selected. Select " + jiraProjects[mentioned] + " to ask it with that project's sources." };
  }
  const target = scope !== "all" ? scope : mentioned ?? "all";

  switch (intent) {
    case "invoice": {
      const result = invoiceAnswer(scope, target, engine, live);
      return { ...result, signal: portfolioSignals(target, live).find(signal => result.ids.includes(signal.id) && signal.category.startsWith("Billing")) };
    }
    case "dependency": {
      if (scope !== "AMC" && scope !== "all") return wrongScope("The ERP and portal dependency review", "AMC");
      const dependency = atlasDependencies(live);
      const ids: string[] = dependency.rows.filter(row => row.status !== null).map(row => row.key);
      if (dependency.rows.some(row => row.links?.some(link => link.issue === "INV-9"))) ids.push("INV-9");
      ids.push(...dependency.blockers.map(link => link.issue));
      return { engine, insufficient: dependency.state !== "Blocking link recorded", text: dependency.text + (docAvailable(live, PORTAL_CRITERIA_PAGE_ID) ? " The Confluence acceptance criteria are still a draft and list both prerequisites, ERP cleanup and upload validation, as open questions for the product owner." : ""),
        ids: [...new Set(ids), ...(docAvailable(live, PORTAL_CRITERIA_PAGE_ID) ? [docId(PORTAL_CRITERIA_PAGE_ID)] : [])],
        followUp: dependency.followUp, signal: dependencySignal(live) };
    }
    case "release": {
      if (scope !== "NA" && scope !== "all") return wrongScope("Release readiness", "NA");
      const assessment = releaseAssessment(live);
      const notes = docAvailable(live, RELEASE_NOTES_PAGE_ID);
      return { engine, ...assessment, signal: releaseSignal(live),
        text: assessment.text + (notes ? " The go/no-go notes of 2026-10-08 in Confluence record that no go-live date is approved and that NA-5 results are a mandatory gate." : ""),
        ids: [...assessment.ids, ...(notes ? [docId(RELEASE_NOTES_PAGE_ID)] : [])] };
    }
    case "review-first": return reviewFirstAnswer(target, engine, live);
    case "overdue": return overdueAnswer(target, jiraProjects[target] ?? name, engine, live);
    case "ticket": return ticketAnswer(issueIds(q), scope, name, engine, live);
    case "bottleneck":
      return { engine, insufficient: true, ids: [], text: "The status history is dominated by Jira setup activity. It does not support a delivery bottleneck ranking." };
    case "status-list": {
      const stage = statusListStage(question);
      const items = tickets.filter(item => stage === "Open" ? status(item) !== "Done" : status(item) === stage);
      const label = stage === "Open" ? "open" : stage;
      const verb = items.length === 1 ? " issue is " : " issues are ";
      return { engine, insufficient: false, ids: items.length ? items.map(item => item.id) : tickets.map(item => item.id),
        text: items.length ? items.length + verb + label + ": " + items.map(item => item.id + " " + item.title).join("; ") + "."
          : stage === "Open" ? "No issues are open in " + name + " in this snapshot." : "No issues in " + name + " have the Jira status " + stage + " in this snapshot." };
    }
    case "unsupported": {
      const topic = matchUnsupported(question)!;
      const withDates = tickets.filter(item => portfolioDueDates(live)[item.id]).length;
      return { engine, insufficient: true, ids: [], followUp: topic.ask,
        text: topic.missing + (topic.topic === "dates" ? " In " + name + ", " + withDates + " of " + tickets.length + " issues have a recorded due date." : "") };
    }
    default: {
      const missing = issueIds(q).filter(id => !tickets.some(item => item.id === id));
      if (missing.length) return { engine, insufficient: true, ids: [], text: missing.join(", ") + " is not in the selected scope (" + name + ").",
        followUp: "Select the project that owns this issue or open it in Jira." };
      return { engine, insufficient: true, ids: [],
        text: "The selected snapshot contains issue summaries, statuses, transition timestamps, draft invoices and some linked records. It does not establish the requested detail. Try: " + portfolioPromptsFor(scope).slice(0, 3).join(" · "),
        followUp: "Name the issue, invoice or decision you need checked, or ask the project owner for a confirmed update." };
    }
  }
}

export function portfolioReport(scope: string, live?: LiveSnapshot) {
  const { name, tickets, metrics } = portfolio(scope, live);
  const open = tickets.filter(ticket => status(ticket) !== "Done");
  const release = scope === "NA" ? releaseReadiness(live) : undefined;
  const dependency = scope === "AMC" ? atlasDependencies(live) : undefined;
  const signals = portfolioSignals(scope, live);
  return [
    "# " + name + " | Delivery brief", "Source: " + (live ? "Refreshed from Jira at " : "Saved Jira snapshot from ") + (live?.at ?? jiraSnapshot).slice(0, 16).replace("T", " ") + " UTC",
    ...(!live && (scope === "all" || scope === healthyDemoProject) ? ["Summit completion is simulated for this offline demonstration. Source Jira statuses may differ."] : []),
    "## Executive summary", metrics.done + " of " + metrics.total + " issues are Done. Completion reflects the imported project scope." +
      (signals.length ? " " + signals.length + " attention " + (signals.length === 1 ? "signal is" : "signals are") + " recorded."
        : " No attention signals are recorded; approvals, agreed dates and dependencies are mostly not in the imported fields."),
    ...(signals.length ? ["## Needs attention", signals.map(signal => "- [" + signal.id + "](https://stsknvlv.atlassian.net/browse/" + signal.id + ") · " +
      signal.category + " · " + signal.title + ". " + signal.message + " Next step: " + nextStep[signal.category]).join("\n")] : []),
    "## Open work", ...open.map(ticket => "- [" + ticket.id + "](https://stsknvlv.atlassian.net/browse/" + ticket.id + ") " + ticket.title + " · " + status(ticket)),
    ...(release ? ["## Release readiness", "**" + release.decision + "**. " + releaseAssessment(live).text,
      ...(release.scheduledDue ? ["Recorded Jira due date: " + release.scheduledDue + "."] : []),
      ...release.rows.map(row => "- " + row.name + ": " + (row.issueStatus
        ? row.issueStatus + " · [" + row.key + "](https://stsknvlv.atlassian.net/browse/" + row.key + ")"
        : "source unavailable")),
      release.nextQuestion] : []),
    "## Workflow evidence", "Delivery cycle time and bottleneck ranking unavailable. Recorded transitions are dominated by workspace setup activity.",
    ...(!live && scope === "NA" ? ["## Billing exception", "September draft: USD 3,970. Northwind logged 54 hours raw, 46 after removing an 8-hour duplicate, and 42 with agreed rates. Four DevOps hours lack a rate. The field discrepancies are listed in the next section. [INV-2](https://stsknvlv.atlassian.net/browse/INV-2)"] : []),
    ...(dependency ? ["## Atlas dependency review", "**" + dependency.state + "**. " + dependency.text,
      ...dependency.rows.map(row => "- " + row.title + ": " + (row.status ? row.status + " · [" + row.key + "](https://stsknvlv.atlassian.net/browse/" + row.key + ")" : "source unavailable") +
        (row.links?.length ? " · " + row.links.map(link => link.relation + " [" + link.issue + "](https://stsknvlv.atlassian.net/browse/" + link.issue + ")").join(", ") : "")),
      dependency.followUp] : []),
    ...(live && (scope === "NA" || scope === "all") ? ["## Billing register", ...live.invoices.filter(invoice => scope === "all" || invoice[1] === scope).map(([id, , amount, approval]) => "- [" + id + "](https://stsknvlv.atlassian.net/browse/" + id + ") · " + (amount === null ? "Amount unavailable" : "USD " + amount.toFixed(2)) + " · " + approval)] : []),
    ...Object.entries(portfolioInvoiceConflicts(live)).filter(([id, items]) => items.length && (live
      ? live.invoices.some(row => row[0] === id && (scope === "all" || row[1] === scope)) : scope === "all" || scope === "NA")).flatMap(([id, items]) =>
      ["## Billing discrepancies · " + id, ...items.map(item => "- " + item), "Approval is unverified. [Review Jira fields](https://stsknvlv.atlassian.net/browse/" + id + ")."]),
    ...(live && scope === "NA" ? ["## Worklog reconciliation", live.northwindBilling ? billingSummary(live.northwindBilling) : "Reconciliation unavailable. Check the source worklogs and billing rules.", ...(live.northwindBilling ? [live.northwindBilling.ids.map(id => "[" + id + "](https://stsknvlv.atlassian.net/browse/" + id + ")").join(", ")] : [])] : []),
    ...((scope === "NA" || scope === "all") ? ["## Confluence billing procedure", billingGuide(live) ? "[" + BILLING_GUIDE.title + "](" + BILLING_GUIDE.url + ")" : billingGuideContext(live)] : []),
    ...(() => {
      const docs = docsForScope(portfolioDocs(live), scope).filter(doc => doc.kind !== "home");
      return docs.length ? ["## Confluence records", docs.map(doc => "- [" + doc.title + "](" + doc.url + ")").join("\n")]
        : ["## Confluence records", "Confluence pages are unavailable for this refresh."];
    })(),
    "## Follow-up", "Confirm delivery dates, dependencies and active blockers with project owners. The imported fields do not establish these details.",
    "## Source coverage", tickets.map(ticket => "[" + ticket.id + "](https://stsknvlv.atlassian.net/browse/" + ticket.id + ")").join(", "),
  ].join("\n\n");
}
