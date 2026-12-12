// Morning briefing for the Overview: the money that is stuck and one list of what needs action, grouped by
// client. Each problem carries a ready message. Clients rated Red come first, then the ones with more money
// at stake. Pending decisions are only counted here; their drafts stay in Follow-ups.
import { jiraProjects } from "./jira-snapshot";
import type { LiveSnapshot } from "./live-snapshot";
import { asOfDay, daysBetween } from "./client-facts";
import { portfolioDueDates, portfolioInvoiceConflicts, portfolioInvoices } from "./portfolio-logic";
import { portfolioBudget } from "./budget";
import { portfolioWeekly } from "./weekly-status";
import { followUps, type FollowUp } from "./follow-ups";

export type BriefingAction = { project: string; title: string; why: string; source: string; draft: FollowUp };
export type BriefingClient = { project: string; name: string; urgent: boolean; money: number; actions: BriefingAction[] };

const usd = (value: number) => "$" + Math.round(value).toLocaleString("en-US");

export function morningBriefing(live?: LiveSnapshot) {
  const budget = portfolioBudget("all", live);
  const drafts = followUps("all", live);
  const due = portfolioDueDates(live);
  const day = asOfDay(live);
  const conflicts = portfolioInvoiceConflicts(live);
  const amounts = new Map(portfolioInvoices(live).map(row => [row[0], row[2] ?? 0]));
  const found: (BriefingAction & { money: number })[] = [];
  const add = (draft: FollowUp, title: string, why: string, source: string, money = 0) =>
    found.push({ project: draft.project, title, why, source, draft, money });

  const earned = budget.acceptedNotInvoiced ? drafts.find(draft => draft.key === "BL-po") : undefined;
  if (earned) add(earned, "Ask for the PO number", usd(budget.acceptedNotInvoiced) + " of accepted work cannot be invoiced without it.", earned.ids[0], budget.acceptedNotInvoiced);

  // The PO request already covers that client's blocked draft, so it is not listed twice.
  for (const draft of drafts.filter(item => item.key.endsWith("-finance") && item.project !== earned?.project && budget.blocked.ids.includes(item.ids[0]))) {
    const id = draft.ids[0];
    const amount = amounts.get(id) ?? 0;
    add(draft, "Get " + id + " approved", usd(amount) + " is blocked: " + (conflicts[id]?.length ? "the invoice has conflicting or missing fields." : "Finance has open questions to answer."), id, amount);
  }

  for (const draft of drafts.filter(item => item.kind === "Overdue").sort((a, b) => (due[a.ids[0]] ?? "").localeCompare(due[b.ids[0]] ?? "")))
    add(draft, "Get a new date for " + draft.subject.split(":")[0], daysBetween(due[draft.ids[0]]!, day) + " days late and still open.", draft.ids[0]);

  const red = new Set(portfolioWeekly(live).filter(item => item.rag === "Red").map(item => item.key));
  const clients: BriefingClient[] = [...new Set(found.map(item => item.project))].map(project => {
    const own = found.filter(item => item.project === project);
    return { project, name: jiraProjects[project] ?? project, urgent: red.has(project), money: own.reduce((sum, item) => sum + item.money, 0), actions: own };
  }).sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.money - a.money || a.name.localeCompare(b.name));

  return {
    asOf: day,
    blocked: budget.blocked.total, blockedIds: budget.blocked.ids,
    notInvoiced: budget.acceptedNotInvoiced,
    decisions: drafts.filter(draft => draft.kind === "Decision").length,
    clients,
    actions: clients.flatMap(client => client.actions),
  };
}
