// Weekly status draft per client: a RAG rating with its reasons, progress, overdue and upcoming
// work with owners, open decisions, risks, billing and next steps. Every line names its source.
// It is a draft for the delivery manager to review before sending, never a sent report.
import { jiraProjects } from "./jira-snapshot";
import { nextStep, portfolio, portfolioDueDates, portfolioInvoices, portfolioSignals } from "./portfolio-logic";
import { status } from "./project";
import type { LiveSnapshot } from "./live-snapshot";
import { activeRaid, addDays, asOfDay, clientFacts, decisionSources, issueKeys, openDecision, ownerLabel, ownerOf, type DecisionRow, type RaidRow } from "./client-facts";
import { portfolioBudget } from "./budget";
import { diffBaseline, type Baseline, type Change } from "./changes";
import type { Signal } from "./manager-signals";

export type Rag = "Red" | "Amber" | "Green";
export type Line = { text: string; ids: string[] };
export type WeeklyStatus = {
  key: string; name: string; rag: Rag; reasons: string[]; headline: string; manager: string; week: string;
  done: number; total: number; inProgress: Line[]; overdue: Line[]; upcoming: Line[];
  decisions: Line[]; risks: Line[]; billing: Line[]; next: Line[]; changes: Change[] | null; sources: string[];
};

const hardDecision = (row: DecisionRow) => /not decided|^open$|approval not recorded/i.test(row.state.trim());
const riskRank = (row: RaidRow) => /high/i.test(row.status) ? 0 : /open/i.test(row.status) ? 1 : /medium/i.test(row.status) ? 2 : 3;
// Monday of the week that contains the given day.
export function weekOf(day: string) {
  const date = new Date(day.slice(0, 10) + "T00:00:00Z");
  const shift = (date.getUTCDay() + 6) % 7;
  return addDays(day, -shift);
}

export function weeklyStatus(key: string, live?: LiveSnapshot, baseline?: Baseline): WeeklyStatus {
  const name = jiraProjects[key] ?? key;
  const day = asOfDay(live);
  const facts = clientFacts(key, live);
  const page = facts.pageId ? [facts.pageId] : [];
  const { tickets, metrics } = portfolio(key, live);
  const signals = portfolioSignals(key, live);
  const due = portfolioDueDates(live);
  const open = tickets.filter(ticket => status(ticket) !== "Done");
  const withOwner = (id: string) => ownerLabel(ownerOf(id, live));
  const budget = portfolioBudget(key, live).clients[0];

  const blocking = signals.filter(signal => signal.category === "Blocked" || signal.category === "Billing data gap");
  const overdueSignals = signals.filter(signal => signal.category === "Overdue");
  const highRisks = facts.raid.filter(row => activeRaid(row) && /high/i.test(row.status));
  const hard = facts.decisions.filter(hardDecision);
  const warnings = budget?.flags.filter(flag => flag.tone === "warning") ?? [];

  const bare = (text: string) => text.trim().replace(/\.+$/, "");
  const firstSentence = (text: string) => bare(text.split(/(?<=\.)\s/)[0]);
  const lateBy = (id: string) => (Date.parse(day) - Date.parse(due[id]!)) / 86400000;
  // Each reason is a short phrase; the headline joins the first two.
  const reasons = [
    ...blocking.map(signal => signal.category === "Blocked" ? signal.id + " " + signal.title + " is blocked" : signal.id + " invoice has conflicting or missing fields"),
    ...overdueSignals.map(signal => signal.id + " " + signal.title + " is " + lateBy(signal.id) + " days late"),
    ...highRisks.map(row => "high risk: " + firstSentence(row.description)),
    ...hard.map(row => "decision pending: " + firstSentence(row.decision)),
    ...signals.filter(signal => signal.category === "Billing review").map(signal => signal.id + " invoice needs review"),
    ...warnings.filter(flag => !blocking.some(signal => flag.ids.includes(signal.id))).map(flag => firstSentence(flag.text)),
  ];
  const rag: Rag = blocking.length || (overdueSignals.length && highRisks.length) || overdueSignals.length >= 2 ? "Red"
    : reasons.length ? "Amber" : "Green";
  const headline = rag === "Green" ? "On track: no attention signals, no open decisions and no high risks recorded."
    : (rag === "Red" ? "Needs action: " : "Watch: ") + reasons.slice(0, 2).join("; ") + (reasons.length > 2 ? "; and " + (reasons.length - 2) + " more" : "") + ".";

  const line = (text: string, ids: string[]): Line => ({ text, ids });
  const signalStep = (signal: Signal) => line(signal.id + ": " + nextStep[signal.category] + " Owner: " + withOwner(signal.id) + ".", [signal.id]);
  return {
    key, name, rag, reasons, headline, week: weekOf(day), manager: facts.engagement["delivery manager"] ?? "Not recorded",
    done: metrics.done, total: metrics.total,
    inProgress: open.filter(ticket => status(ticket) !== "To Do").map(ticket => line(ticket.id + " " + ticket.title + " · " + status(ticket) + " · " + withOwner(ticket.id), [ticket.id])),
    overdue: overdueSignals.map(signal => line(signal.id + " " + signal.title + " · due " + due[signal.id] + ", " + (Date.parse(day) - Date.parse(due[signal.id]!)) / 86400000 + " days late · " + withOwner(signal.id), [signal.id])),
    upcoming: open.filter(ticket => due[ticket.id] && due[ticket.id]! >= day && due[ticket.id]! <= addDays(day, 14))
      .sort((a, b) => due[a.id]!.localeCompare(due[b.id]!))
      .map(ticket => line(ticket.id + " " + ticket.title + " · due " + due[ticket.id] + " · " + withOwner(ticket.id), [ticket.id])),
    decisions: facts.decisions.filter(openDecision).map(row => line(row.decision + " · " + row.state + " since " + row.date, [...decisionSources(row, live), ...page])),
    risks: facts.raid.filter(activeRaid).sort((a, b) => riskRank(a) - riskRank(b)).map(row => line(row.type + " · " + row.status + ": " + row.description + " Owner: " + row.owner + ".", [...issueKeys(row.description), ...page])),
    billing: [
      ...portfolioInvoices(live).filter(row => row[1] === key).map(([id, , amount, approval]) => line(id + " · " + (amount === null ? "amount unavailable" : "$" + amount.toLocaleString("en-US")) + " · " + approval, [id])),
      ...warnings.map(flag => line(flag.text, flag.ids)),
    ],
    next: [
      ...signals.map(signalStep),
      ...hard.map(row => line("Get a decision: " + row.decision + " (" + row.record + ").", [...decisionSources(row, live), ...page])),
    ],
    changes: baseline ? diffBaseline(baseline, live, key) : null,
    sources: [...new Set([...tickets.map(ticket => ticket.id), ...portfolioInvoices(live).filter(row => row[1] === key).map(row => row[0]), ...page])],
  };
}

const jiraLink = (id: string) => id.startsWith("CONF-") ? "" : "[" + id + "](https://stsknvlv.atlassian.net/browse/" + id + ")";
const list = (lines: Line[], empty: string) => lines.length ? lines.map(item => "- " + item.text).join("\n") : empty;

export function weeklyMarkdown(item: WeeklyStatus, pageUrl?: string): string {
  return [
    "# " + item.name + " · Weekly status · week of " + item.week,
    "**Status: " + item.rag + ".** " + item.headline,
    "Delivery manager: " + item.manager + ". Progress: " + item.done + " of " + item.total + " issues done.",
    ...(item.changes ? ["## Changes since the last review", list(item.changes.map(change => ({ text: change.id + ": " + change.text, ids: [change.id] })), "No changes recorded.")] : []),
    "## In progress", list(item.inProgress, "Nothing in progress."),
    "## Overdue", list(item.overdue, "Nothing overdue."),
    "## Due in the next two weeks", list(item.upcoming, "No due dates in the next two weeks."),
    "## Decisions needed", list(item.decisions, "No open decisions in the decision log."),
    "## Risks and issues", list(item.risks, "No open risks or issues in the RAID log."),
    "## Billing", list(item.billing, "No draft invoices for this client."),
    "## Next steps", list(item.next, "No actions recorded."),
    "Sources: " + item.sources.filter(id => !id.startsWith("CONF-")).map(jiraLink).join(", ") + (pageUrl ? ", [client page in Confluence](" + pageUrl + ")" : ""),
    "Draft prepared by Steerdesk from Jira and Confluence. Review before sending.",
  ].join("\n\n");
}

export function portfolioWeekly(live?: LiveSnapshot, baseline?: Baseline) {
  return Object.keys(jiraProjects).map(key => weeklyStatus(key, live, baseline))
    .sort((a, b) => ["Red", "Amber", "Green"].indexOf(a.rag) - ["Red", "Amber", "Green"].indexOf(b.rag) || a.name.localeCompare(b.name));
}
