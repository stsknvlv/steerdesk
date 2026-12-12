// "What changed since my last review": the manager marks the current state as reviewed, and the next
// look (or a Jira refresh) lists what moved. The baseline lives in the browser; this module is pure.
import { healthyDemoProject, portfolio, portfolioDueDates, portfolioInvoices, portfolioSignals } from "./portfolio-logic";
import { status } from "./project";
import { jiraProjects } from "./jira-snapshot";
import { clientFacts } from "./client-facts";
import type { LiveSnapshot } from "./live-snapshot";

export type Baseline = {
  savedAt: string; dataAt: string;
  issues: Record<string, { status: string; due: string | null }>;
  invoices: Record<string, { amount: number | null; approval: string }>;
  signals: string[];
  decisions: Record<string, string>;
};
export type Change = { project: string; id: string; kind: "status" | "due" | "new" | "invoice" | "signal-new" | "signal-cleared" | "decision"; text: string };

const signalKey = (id: string, category: string) => id + " · " + category;
const decisionKey = (project: string, date: string, decision: string) => project + " · " + date + " · " + decision.slice(0, 80);

export function makeBaseline(live: LiveSnapshot | undefined, savedAt: string): Baseline {
  const due = portfolioDueDates(live);
  return {
    savedAt, dataAt: live?.at ?? "snapshot",
    issues: Object.fromEntries(portfolio("all", live).tickets.map(ticket => [ticket.id, { status: status(ticket), due: due[ticket.id] ?? null }])),
    invoices: Object.fromEntries(portfolioInvoices(live).map(([id, , amount, approval]) => [id, { amount, approval }])),
    signals: portfolioSignals("all", live).map(signal => signalKey(signal.id, signal.category)),
    decisions: Object.fromEntries(Object.keys(jiraProjects).flatMap(project => clientFacts(project, live).decisions.map(row => [decisionKey(project, row.date, row.decision), row.state]))),
  };
}

export function diffBaseline(before: Baseline, live: LiveSnapshot | undefined, scope = "all"): Change[] {
  const now = makeBaseline(live, before.savedAt);
  const inScope = (id: string) => scope === "all" || id.startsWith(scope + "-") || id.startsWith(scope + " ·");
  const projectOf = (id: string) => id.split(/[- ]/)[0];
  const invoiceProject = Object.fromEntries(portfolioInvoices(live).map(row => [row[0], row[1]]));
  const changes: Change[] = [];
  for (const [id, item] of Object.entries(now.issues)) {
    if (!inScope(id)) continue;
    const old = before.issues[id];
    if (!old) { changes.push({ project: projectOf(id), id, kind: "new", text: "New issue, status " + item.status + "." }); continue; }
    // The offline Summit statuses are simulated as Done, so a refresh would report artificial reopenings.
    const simulated = before.dataAt === "snapshot" && live !== undefined && id.startsWith(healthyDemoProject + "-");
    if (old.status !== item.status && !simulated) changes.push({ project: projectOf(id), id, kind: "status", text: "Status " + old.status + " → " + item.status + "." });
    if (old.due !== item.due) changes.push({ project: projectOf(id), id, kind: "due", text: "Due date " + (old.due ?? "none") + " → " + (item.due ?? "none") + "." });
  }
  for (const [id, item] of Object.entries(now.invoices)) {
    const project = invoiceProject[id] ?? "";
    if (scope !== "all" && project !== scope) continue;
    const old = before.invoices[id];
    if (!old) changes.push({ project, id, kind: "invoice", text: "New draft invoice: " + item.approval + "." });
    else if (old.approval !== item.approval || old.amount !== item.amount) changes.push({ project, id, kind: "invoice",
      text: (old.approval !== item.approval ? "Approval state " + old.approval + " → " + item.approval + ". " : "") + (old.amount !== item.amount ? "Amount " + (old.amount ?? "none") + " → " + (item.amount ?? "none") + "." : "") });
  }
  const signalProject = (key: string) => { const id = key.split(" · ")[0]; return id.startsWith("INV-") ? invoiceProject[id] ?? "" : projectOf(id); };
  for (const key of now.signals.filter(key => !before.signals.includes(key))) if (scope === "all" || signalProject(key) === scope)
    changes.push({ project: signalProject(key), id: key.split(" · ")[0], kind: "signal-new", text: "New signal: " + key.split(" · ")[1] + "." });
  for (const key of before.signals.filter(key => !now.signals.includes(key))) if (scope === "all" || signalProject(key) === scope)
    changes.push({ project: signalProject(key), id: key.split(" · ")[0], kind: "signal-cleared", text: "Signal cleared: " + key.split(" · ")[1] + "." });
  for (const [key, state] of Object.entries(now.decisions)) {
    if (!inScope(key) || before.decisions[key] === undefined || before.decisions[key] === state) continue;
    changes.push({ project: projectOf(key), id: key.split(" · ").slice(2).join(" · "), kind: "decision", text: "Decision log state " + before.decisions[key] + " → " + state + "." });
  }
  return changes;
}

// Status transitions recorded in Jira after a date, read from the issue histories.
export function transitionsSince(day: string, scope: string, live?: LiveSnapshot) {
  return portfolio(scope, live).tickets.flatMap(ticket => ticket.history.slice(1).map((entry, index) => ({ id: ticket.id, from: ticket.history[index].status, to: entry.status, at: entry.at })))
    .filter(item => item.at.slice(0, 10) > day).sort((a, b) => b.at.localeCompare(a.at));
}
