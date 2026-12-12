// Budget and cash view: contract limits per client, how much of each limit the last period used,
// what the same pace means for the next period, and money that is earned but not invoiced yet.
// Contract terms and period hours mirror the billing rules issues (X-1) and the invoice drafts;
// tests check that the source texts still say the same. Projections repeat the recorded pace only.
import { jiraProjects } from "./jira-snapshot";
import { portfolioInvoices } from "./portfolio-logic";
import type { InvoiceRow, LiveSnapshot } from "./live-snapshot";
import { asOfDay, clientFacts, daysBetween, recordsFor } from "./client-facts";
import { pageUrl } from "./confluence";

export type Tone = "warning" | "attention" | "ok";
export type BudgetFlag = { tone: Tone; text: string; ids: string[] };
export type ClientBudget = {
  key: string; name: string; model: string; sources: string[];
  drafted: number | null; prior: number | null; change: number | null;
  usage?: { label: string; used: number; limit: number; note?: string };
  projection: string; flags: BudgetFlag[];
};

// One example billing period: Monday 2026-09-07 to Friday 2026-09-25.
export const PERIOD = { start: "2026-09-07", end: "2026-09-25", workingDays: 15, label: "Sep 7–25, 2026" };

export const contracts = {
  NA: { model: "Time and material, 50-hour cap per period", rules: "NA-1", cap: 50, prior: 3600, poRequired: true, poReceived: false },
  CPRG: { model: "Retainer $12,000 a month, 20 hours included, overage $85/h", rules: "CPRG-1", included: 20, fee: 12000, overageRate: 85, prior: 12000, poRequired: false, poReceived: true },
  HES: { model: "Time and material, weekend hours ×1.5", rules: "HES-1", prior: 9800, varianceLimit: 0.4, poRequired: false, poReceived: true },
  BL: { model: "Fixed price by accepted milestone", rules: "BL-1", prior: 12000, poRequired: true, poReceived: false },
  AMC: { model: "Time and material, $95/h for any role", rules: "AMC-1", rate: 95, prior: 2900, poRequired: false, poReceived: true },
  SFG: { model: "Time and material, invoiced weekly", rules: "SFG-1", prior: 5890, priorWeeks: 4, poRequired: true, poReceived: true },
} as const;

// Hours of the example period, as written in the invoice drafts (the Northwind figures come from its worklogs).
export const periodHours = {
  NA: { raw: 54, reviewed: 46, rated: 42, unrated: 4, source: "INV-2" },
  CPRG: { logged: 30, source: "INV-4" },
  AMC: { logged: 32 + 55 / 60, billed: 33, source: "INV-9" },
  SFG: { weeks: [["INV-6", 18], ["INV-7", 14], ["INV-8", 12]] as [string, number][] },
} as const;

const usd = (value: number) => "$" + Math.round(value).toLocaleString("en-US");
const pct = (value: number) => Math.round(value * 100) + "%";
const hrs = (value: number) => (Math.round(value * 10) / 10).toLocaleString("en-US") + " h";
const perDay = (hours: number) => hours / PERIOD.workingDays;

const invoicesOf = (key: string, live?: LiveSnapshot) => portfolioInvoices(live).filter(row => row[1] === key);
const sum = (rows: readonly InvoiceRow[]) => rows.some(row => row[2] === null) ? null : rows.reduce((total, row) => total + (row[2] ?? 0), 0);
const inReview = (row: InvoiceRow) => /review|conflict|unavailable/i.test(row[3]);

function clientBudget(key: keyof typeof contracts, live?: LiveSnapshot): ClientBudget {
  const terms = contracts[key];
  const rows = invoicesOf(key, live);
  const drafted = sum(rows);
  const change = drafted !== null && terms.prior ? (drafted - terms.prior) / terms.prior : null;
  const base = { key, name: jiraProjects[key] ?? key, model: terms.model, drafted, prior: terms.prior, change,
    sources: [terms.rules, ...rows.map(row => row[0])] };
  const flags: BudgetFlag[] = [];
  if (terms.poRequired && !terms.poReceived) flags.push({ tone: "warning", text: "PO number required on every invoice and not received yet, so the draft cannot be sent.", ids: [terms.rules] });

  switch (key) {
    case "NA": {
      const check = live?.northwindBilling;
      const hours = check ? { raw: check.rawHours, reviewed: check.reviewedHours, unrated: check.unpricedHours } : periodHours.NA;
      const cap = check?.cap ?? contracts.NA.cap;
      const rawDay = Math.ceil(cap / perDay(hours.raw));
      flags.push({ tone: hours.reviewed > cap ? "warning" : hours.reviewed / cap >= 0.85 ? "attention" : "ok",
        text: hrs(hours.reviewed) + " of the " + cap + "-hour cap used after removing the duplicate (" + pct(hours.reviewed / cap) + "). Raw logged time was " + hrs(hours.raw) + ".", ids: ["INV-2", "NA-1"] });
      if (hours.unrated) flags.push({ tone: "warning", text: hrs(hours.unrated) + " of DevOps work have no agreed rate, so they cannot be billed until a rate is agreed.", ids: ["NA-1", "INV-2"] });
      return { ...base, flags, usage: { label: "Hour cap", used: hours.reviewed, limit: cap, note: "raw log " + hrs(hours.raw) },
        projection: "At the September pace (" + hrs(perDay(hours.reviewed)) + " per working day) the next period ends near " + hrs(hours.reviewed) + ", " + hrs(cap - hours.reviewed) +
          " under the cap. If the raw log repeats, the cap is reached on working day " + rawDay + " of " + PERIOD.workingDays + " and the rest is unbillable." };
    }
    case "CPRG": {
      const { logged } = periodHours.CPRG;
      const over = Math.max(0, logged - contracts.CPRG.included);
      const day = Math.ceil(contracts.CPRG.included / perDay(logged));
      flags.push({ tone: over > 0 ? "attention" : "ok", text: hrs(logged) + " logged against " + contracts.CPRG.included + " included hours: " + hrs(over) + " overage, " + usd(over * contracts.CPRG.overageRate) + " confirmed by the client.", ids: ["INV-4", "CPRG-1"] });
      return { ...base, flags, usage: { label: "Included hours", used: logged, limit: contracts.CPRG.included },
        projection: "At the same pace the included hours run out on working day " + day + " of the month and overage is about " + usd(over * contracts.CPRG.overageRate) +
          " a month (" + usd(over * contracts.CPRG.overageRate * 12) + " a year). The client page lists growing overage as a risk: plan recurring requests into the retainer or agree a higher allowance." };
    }
    case "HES": {
      if (change !== null && Math.abs(change) > contracts.HES.varianceLimit) flags.push({ tone: "warning", text: "The draft is " + pct(Math.abs(change)) + (change < 0 ? " lower" : " higher") + " than the previous period (" + usd(contracts.HES.prior) + "). The billing rules require a check above 40%.", ids: ["INV-5", "HES-1"] });
      const weekend = clientFacts("HES", live).decisions.find(row => /weekend/i.test(row.decision));
      if (weekend && !/^decided$/i.test(weekend.state)) flags.push({ tone: "warning", text: "Weekend hours are billed at 1.5× without a recorded client approval. Get the approval in writing or bill them at the normal rate.", ids: ["HES-1", ...(clientFacts("HES", live).pageId ? [clientFacts("HES", live).pageId!] : [])] });
      flags.push({ tone: "attention", text: "Three hours logged on HES-3 after its closure on 2026-09-11 are excluded from the draft.", ids: ["INV-5", "HES-3"] });
      return { ...base, flags,
        projection: "Hours are not itemised in the draft, so no pace is projected. Explain the drop before approval: less work, excluded hours or a missing entry." };
    }
    case "BL": {
      const facts = clientFacts("BL", live);
      const accepted = facts.milestones.find(row => /accepted/i.test(row.plan) && !/invoiced$/i.test(row.plan.trim()));
      const progress = facts.milestones.find(row => /in progress/i.test(row.plan));
      const acceptedOn = accepted?.plan.match(/\d{4}-\d{2}-\d{2}/)?.[0];
      if (accepted && acceptedOn) flags.push({ tone: "warning", text: accepted.name + " (" + accepted.value + ") was accepted on " + acceptedOn + " and is still not invoiced: " + daysBetween(acceptedOn, asOfDay(live)) + " days of delayed cash, waiting for the client's PO.", ids: [accepted.issue, "INV-3", ...(facts.pageId ? [facts.pageId] : [])] });
      if (progress) flags.push({ tone: "attention", text: progress.name + " (" + progress.value + ") is next. " + progress.plan, ids: [progress.issue] });
      return { ...base, change: null, flags,
        projection: "Fixed price: logged hours are not billed, so overruns cost margin, not the client. The next " + (progress?.value ?? "milestone") + " arrives only after acceptance." };
    }
    case "AMC": {
      const { logged, billed } = periodHours.AMC;
      flags.push({ tone: "ok", text: hrs(logged) + " logged, rounded to " + billed + " h × $95 = " + usd(billed * 95) + ".", ids: ["INV-9", "AMC-1"] });
      return { ...base, flags,
        projection: "At the September pace (" + hrs(perDay(logged)) + " per working day) the next period is about " + usd(Math.round(logged * 2) / 2 * 95) + ". Payment terms are 60 days, the longest in the portfolio." };
    }
    case "SFG": {
      const weeks = periodHours.SFG.weeks;
      const weekly = drafted !== null ? drafted / weeks.length : null;
      const priorWeekly = contracts.SFG.prior / contracts.SFG.priorWeeks;
      flags.push({ tone: "ok", text: "PO-SF-4471 is recorded for every weekly invoice.", ids: ["SFG-1"] });
      if (weekly !== null) flags.push({ tone: weekly < priorWeekly * 0.8 ? "attention" : "ok", text: "Average week " + usd(weekly) + " against " + usd(priorWeekly) + " in August (" + (weekly >= priorWeekly ? "+" : "−") + pct(Math.abs(weekly - priorWeekly) / priorWeekly) + ").", ids: weeks.map(([id]) => id) });
      return { ...base, change: weekly !== null ? (weekly - priorWeekly) / priorWeekly : null,
        flags, projection: "Weekly hours fell from " + weeks[0][1] + " h to " + weeks.at(-1)![1] + " h as UAT ends. Expect smaller weekly invoices unless new scope is agreed." };
    }
  }
}

export function portfolioBudget(scope: string, live?: LiveSnapshot) {
  const keys = (Object.keys(contracts) as (keyof typeof contracts)[]).filter(key => scope === "all" || key === scope);
  const clients = keys.map(key => clientBudget(key, live));
  const rows = portfolioInvoices(live).filter(row => scope === "all" || row[1] === scope);
  const day = asOfDay(live);
  const records = recordsFor(live);
  const blocked = rows.filter(inReview);
  const waiting = rows.filter(row => !inReview(row));
  const late = rows.filter(row => records[row[0]]?.due && records[row[0]].due! < day);
  const accepted = clients.flatMap(client => client.key === "BL" ? clientFacts("BL", live).milestones.filter(row => /accepted/i.test(row.plan) && !/invoiced$/i.test(row.plan.trim())) : []);
  return {
    clients, asOf: day,
    drafted: sum(rows), blocked: { total: sum(blocked), ids: blocked.map(row => row[0]) },
    waiting: { total: sum(waiting), ids: waiting.map(row => row[0]) },
    late: { total: sum(late), ids: late.map(row => row[0]) },
    acceptedNotInvoiced: accepted.reduce((total, row) => total + Number(row.value.replace(/[^\d.]/g, "")), 0),
  };
}

export function budgetMarkdown(scope: string, live?: LiveSnapshot): string {
  const budget = portfolioBudget(scope, live);
  const link = (id: string) => id.startsWith("CONF-") ? "[client page](" + pageUrl(id.slice(5)) + ")" : "[" + id + "](https://stsknvlv.atlassian.net/browse/" + id + ")";
  return [
    "# Budget and cash · " + (scope === "all" ? "All clients" : jiraProjects[scope]),
    "As of " + budget.asOf + ". Example billing period " + PERIOD.label + ". Projections repeat the recorded pace; they are not a forecast of new work.",
    "## Cash",
    ["- Drafted for the period: " + (budget.drafted === null ? "unavailable" : usd(budget.drafted)),
      "- Blocked by open questions: " + (budget.blocked.total === null ? "unavailable" : usd(budget.blocked.total)) + " (" + budget.blocked.ids.join(", ") + ")",
      "- Ready, waiting for Finance approval: " + (budget.waiting.total === null ? "unavailable" : usd(budget.waiting.total)),
      "- Still drafts after their planned payment date: " + (budget.late.total === null ? "unavailable" : usd(budget.late.total)) + " (" + budget.late.ids.length + " drafts)",
      ...(budget.acceptedNotInvoiced ? ["- Accepted milestone value not invoiced: " + usd(budget.acceptedNotInvoiced)] : [])].join("\n"),
    ...budget.clients.flatMap(client => ["## " + client.name,
      client.model + ". Drafted " + (client.drafted === null ? "unavailable" : usd(client.drafted)) + (client.change !== null ? " (" + (client.change >= 0 ? "+" : "−") + pct(Math.abs(client.change)) + " against the previous period)" : "") + ".",
      client.flags.map(flag => "- " + flag.text + " " + flag.ids.map(link).join(", ")).join("\n"),
      "Projection: " + client.projection]),
  ].join("\n\n");
}
