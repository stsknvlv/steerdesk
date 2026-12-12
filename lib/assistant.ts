// The assistant the screen uses. It routes money, ownership, call, change and status questions to the
// manager tools, understands Russian phrasings, and leaves everything else to the portfolio answer engine.
// Rules only: no model calls, and answers stay in English like the rest of the interface.
import { jiraProjects } from "./jira-snapshot";
import type { LiveSnapshot } from "./live-snapshot";
import { issueIds } from "./assistant-intents";
import { portfolio, portfolioAnswer, portfolioDueDates, portfolioPromptsFor, portfolioSignals, type PortfolioAnswer } from "./portfolio-logic";
import { status } from "./project";
import { asOfDay, ownerLabel, ownerOf } from "./client-facts";
import { portfolioBudget } from "./budget";
import { callBrief } from "./call-brief";
import { portfolioWeekly, weeklyStatus } from "./weekly-status";
import { diffBaseline, type Baseline } from "./changes";
import { morningBriefing } from "./briefing";

export type ToolView = "Billing" | "Call prep" | "Follow-ups" | "Weekly status";
// Something Claude prepares next to its answer. The manager presses the button; nothing is sent automatically.
export type ChatAction = { type: "email" | "open" | "call" | "jira_comment"; label: string; email: string; subject: string; body: string; view: string; project: string; issue: string };
export const chatViews = ["Overview", "Weekly status", "Call prep", "Follow-ups", "Billing", "Data check", "Sources"] as const;
export type AssistantAnswer = PortfolioAnswer & { lines?: string[]; open?: { view: ToolView; project?: string }; actions?: ChatAction[] };

const clientNames: [RegExp, string][] = [
  [/atlas|атлас|\bamc\b/, "AMC"], [/bluebird|блюб[еёрд]|блубер|\bbl\b/, "BL"], [/cedar|pine|седар|сидар|кедр|\bcprg\b/, "CPRG"],
  [/helios|гелиос|хелиос|\bhes\b/, "HES"], [/northwind|нортв[иай]нд|норсвинд/, "NA"], [/summit|саммит|\bsfg\b/, "SFG"],
];

const asks = {
  changes: /what changed|changes? since|since (last|yesterday|my)|what is new|whats new|recent changes|что (изменил|поменял|нового)|изменения/,
  call: /\b(call|meeting|agenda)\b|prepare me|brief me|звонк|звонок|созвон|встреч|повестк/,
  owner: /\bwho\b|owner|\bowns\b|assignee|responsible|overload|workload|busiest|capacity|кто |отвеча|ответствен|перегруж|загружен|исполнител/,
  today: /what (should|do) i do|today|to ?do list|action list|who should i (chase|write)|что (мне )?(делать|сделать)|на сегодня|кому написать/,
  money: /\b(money|cash|budget|revenue|unbilled|overage|retainer)\b|how much|not (yet )?invoiced|hour cap|деньг|денег|сумм|бюджет|не выставлен|лимит часов|сколько зависл/,
  status: /\bhow is\b|\bhow are\b|weekly|status report|\brag\b|status of|как дела|статус|сводк/,
};
// Russian wording of questions the base engine already answers.
const russian: [RegExp, string][] = [
  [/просроч|опазд|опозд/, "What is overdue?"],
  [/с чего начать|что проверить|в первую очередь|риск|внимани/, "What should I check first?"],
  [/релиз|запуск|запустить|выкатить|прод\b/, "Is Northwind ready to launch?"],
  [/портал|зависимост|блокирует/, "Is the portal waiting for ERP cleanup?"],
  [/сч[её]т|инвойс/, "Which draft invoices need review?"],
];

const usd = (value: number | null) => value === null ? "an unavailable amount" : "$" + Math.round(value).toLocaleString("en-US");
const plural = (count: number, word: string) => count + " " + word + (count === 1 ? "" : "s");

export function assistantPromptsFor(scope: string): string[] {
  const own = scope === "all" ? ["How much money is blocked?", "Who owns the open work?", "Prepare me for the Bluebird call", "What should I do today?"]
    : ["Prepare me for the call", "How much money is blocked?", "Who owns the open work?"];
  return [...portfolioPromptsFor(scope), ...own];
}

export function assistantAnswer(scope: string, question: string, live?: LiveSnapshot, baseline?: Baseline): AssistantAnswer {
  const engine = live ? "Local engine · refreshed Jira snapshot" : "Local engine · Jira snapshot";
  const q = question.toLowerCase().replace(/ё/g, "е").trim();
  const named = clientNames.find(([pattern]) => pattern.test(q))?.[1];
  const target = scope !== "all" ? scope : named ?? "all";
  const name = jiraProjects[target] ?? "the portfolio";
  const base = (value: string) => portfolioAnswer(scope, value, live);
  const margin = /\b(margin|profit|cost|costs)\b|марж|прибыл|себестоим/.test(q);
  const intent = margin ? undefined : (Object.keys(asks) as (keyof typeof asks)[]).find(key => asks[key].test(q + " "));

  if (intent && named && scope !== "all" && named !== scope) return { engine, insufficient: true, ids: [],
    text: "This question is about " + jiraProjects[named] + ", but " + jiraProjects[scope] + " is selected. Select " + jiraProjects[named] + " to ask it with that project's sources." };

  if (intent === "money") {
    const budget = portfolioBudget(target, live);
    const flags = budget.clients.flatMap(client => client.flags.filter(flag => flag.tone === "warning").map(flag => ({ ...flag, client: client.name })));
    return { engine, insufficient: false, ids: [...new Set([...budget.blocked.ids, ...flags.flatMap(flag => flag.ids)])],
      text: "As of " + budget.asOf + ", " + name + " has " + usd(budget.drafted) + " in drafts. " + usd(budget.blocked.total) + " is blocked by open questions (" + (budget.blocked.ids.join(", ") || "none") + "), " +
        usd(budget.waiting.total) + " is waiting for Finance approval" + (budget.acceptedNotInvoiced ? ", and " + usd(budget.acceptedNotInvoiced) + " of accepted work is not invoiced yet" : "") + ".",
      lines: flags.map(flag => flag.client + ": " + flag.text), open: { view: "Billing", project: target } };
  }

  if (intent === "call") {
    if (target === "all") {
      const red = portfolioWeekly(live).filter(item => item.rag === "Red").map(item => item.name);
      return { engine, insufficient: true, ids: [], text: "Name the client to prepare for." + (red.length ? " Rated Red now: " + red.join(", ") + "." : ""), open: { view: "Call prep" } };
    }
    const brief = callBrief(target, live);
    return { engine, insufficient: false, ids: brief.sources.slice(0, 6), text: "30-minute brief for " + brief.name + ". Status " + brief.rag + ". " + brief.headline,
      lines: [...brief.agenda.map(item => item.minutes + " min · " + item.topic), ...brief.questions.slice(0, 3).map(item => "Ask: " + item.text)],
      open: { view: "Call prep", project: target } };
  }

  if (intent === "owner") {
    const ids = issueIds(q);
    if (ids.length) return { engine, insufficient: ids.every(id => !ownerOf(id, live)), ids, text: ids.map(id => id + ": " + ownerLabel(ownerOf(id, live)) + ".").join(" ") };
    const due = portfolioDueDates(live);
    const day = asOfDay(live);
    const people = new Map<string, { open: string[]; late: number }>();
    for (const ticket of portfolio(target, live).tickets.filter(item => status(item) !== "Done")) {
      const label = ownerLabel(ownerOf(ticket.id, live));
      const row = people.get(label) ?? { open: [], late: 0 };
      row.open.push(ticket.id);
      if (due[ticket.id] && due[ticket.id]! < day) row.late += 1;
      people.set(label, row);
    }
    const rows = [...people].sort((a, b) => b[1].open.length - a[1].open.length || b[1].late - a[1].late);
    if (!rows.length) return { engine, insufficient: true, ids: [], text: "No open issue is recorded in " + name + "." };
    return { engine, insufficient: false, ids: rows[0][1].open,
      text: "Open issues by recorded owner in " + name + ". " + (rows[0][1].open.length === 1 ? "Nobody holds more than one. " : rows[0][0] + " holds the most. ") + "This counts issues, not hours or capacity, so it shows where to ask, not who is overloaded.",
      lines: rows.slice(0, 6).map(([label, row]) => label + ": " + plural(row.open.length, "open issue") + (row.late ? ", " + row.late + " late" : "") + " (" + row.open.join(", ") + ")") };
  }

  if (intent === "today") {
    const actions = morningBriefing(live).actions.filter(action => target === "all" || action.project === target);
    const signals = portfolioSignals(target, live);
    if (!actions.length) return signals.length ? base("What should I check first?") : { engine, insufficient: true, ids: [], text: "No action stands out in " + name + " in this snapshot." };
    return { engine, insufficient: false, ids: [...new Set(actions.flatMap(action => action.draft.ids))], text: "Start with these, money first. A ready message is waiting in Follow-ups for each.",
      lines: actions.map((action, index) => (index + 1) + ". " + jiraProjects[action.project] + ": " + action.title + ". " + action.why), open: { view: "Follow-ups", project: target } };
  }

  if (intent === "changes") {
    if (!baseline) return { engine, insufficient: true, ids: [], text: "No review is saved in this browser, so there is nothing to compare with. Mark the current state as reviewed in Weekly status, and the next visit lists every change.", open: { view: "Weekly status", project: target } };
    const changes = diffBaseline(baseline, live, target);
    return { engine, insufficient: false, ids: [...new Set(changes.map(change => change.id).filter(id => /^[A-Z]+-\d+$/.test(id)))],
      text: changes.length ? plural(changes.length, "change") + " in " + name + " since your last review." : "No changes in " + name + " since your last review.",
      lines: changes.slice(0, 8).map(change => change.id + ": " + change.text), open: { view: "Weekly status", project: target } };
  }

  if (intent === "status") {
    if (target !== "all") {
      const item = weeklyStatus(target, live, baseline);
      return { engine, insufficient: false, ids: item.sources.slice(0, 6), text: item.name + ": " + item.rag + ". " + item.headline, open: { view: "Weekly status", project: target } };
    }
    const all = portfolioWeekly(live, baseline);
    return { engine, insufficient: false, ids: [], text: "Status across the six clients:", lines: all.map(item => item.rag + " · " + item.name + ". " + item.headline), open: { view: "Weekly status" } };
  }

  const translated = russian.find(([pattern]) => pattern.test(q))?.[1];
  if (translated && /[а-я]/.test(q)) return base(named && !translated.includes(jiraProjects[named].split(" ")[0]) ? translated + " " + jiraProjects[named] : translated);
  return base(question);
}
