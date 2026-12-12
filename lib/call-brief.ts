// One-page brief before a client call: who is involved, a 30-minute agenda built from the open items,
// the questions to ask and the actions still open from earlier meetings. Built from the weekly status
// inputs, so the call and the status report never disagree.
import type { LiveSnapshot } from "./live-snapshot";
import { activeRaid, clientFacts, decisionRecords, decisionSources, issueKeys, ownerLabel, ownerOf, billingRules, type DecisionRow } from "./client-facts";
import { weeklyStatus, type Line } from "./weekly-status";
import { portfolioSignals } from "./portfolio-logic";
import { portfolioBudget } from "./budget";

export type AgendaItem = { minutes: number; topic: string; ids: string[] };
export type CallBrief = {
  key: string; name: string; manager: string; rag: string; headline: string;
  people: string[]; agenda: AgendaItem[]; questions: Line[]; openActions: Line[]; watch: Line[]; sources: string[];
};

const hard = (row: DecisionRow) => /not decided|^open$|approval not recorded|conditional/i.test(row.state.trim());

export function callBrief(key: string, live?: LiveSnapshot): CallBrief {
  const status = weeklyStatus(key, live);
  const facts = clientFacts(key, live);
  const page = facts.pageId ? [facts.pageId] : [];
  const rules = billingRules(key, live);
  const signals = portfolioSignals(key, live);
  const budget = portfolioBudget(key, live).clients[0];
  const people = Object.entries(facts.engagement).filter(([field]) => /manager|owner|sponsor|lead/i.test(field))
    .map(([field, value]) => field[0].toUpperCase() + field.slice(1) + ": " + value);
  if (rules["billing contact"]) people.push("Billing contact: " + rules["billing contact"]);

  const decisions = facts.decisions.filter(hard);
  const overdue = signals.filter(signal => signal.category === "Overdue" || signal.category === "Blocked");
  const billing = signals.filter(signal => signal.category.startsWith("Billing"));
  const questions: Line[] = [
    ...decisions.map(row => ({ text: (/conditional/i.test(row.state) ? "Is the condition met? " : "Can we decide today: ") + row.decision, ids: [...decisionSources(row, live), ...page] })),
    ...overdue.map(signal => ({ text: signal.id + " " + signal.title + " is past its date. What is the realistic new date, and what do you need from us? (" + ownerLabel(ownerOf(signal.id, live)) + ")", ids: [signal.id] })),
    ...(budget?.flags.filter(flag => /PO number/i.test(flag.text)).map(flag => ({ text: "When can you send the PO number? The draft cannot be sent without it.", ids: flag.ids })) ?? []),
    ...facts.raid.filter(row => activeRaid(row) && /high/i.test(row.status)).map(row => ({ text: "Risk to agree a response for: " + row.description, ids: [...issueKeys(row.description), ...page] })),
  ];
  // "To do:" actions in the decision records of earlier meetings.
  const records = decisionRecords(key, live);
  const openActions = records.flatMap(doc => [...doc.body.matchAll(/^\s*[*-]\s+To do:\s+(.+)$/gm)].map(match => ({ text: match[1].trim() + " (" + doc.title + ")", ids: [...issueKeys(match[1]), "CONF-" + doc.id] })));

  const agenda: AgendaItem[] = [{ minutes: 5, topic: "Status recap: " + status.rag + ". " + status.done + " of " + status.total + " issues done", ids: [] }];
  let left = 20;
  const add = (minutes: number, topic: string, ids: string[]) => { if (left >= minutes) { agenda.push({ minutes, topic, ids }); left -= minutes; } };
  // Decisions first (two at most), then late work and billing; the recap and the wrap-up frame the call.
  for (const row of decisions.slice(0, 2)) add(6, "Decision: " + row.decision, [...decisionSources(row, live), ...page]);
  if (overdue.length) add(4, "Late work and new dates: " + overdue.map(signal => signal.id).join(", "), overdue.map(signal => signal.id));
  if (billing.length) add(4, "Billing: " + billing.map(signal => signal.id).join(", "), billing.map(signal => signal.id));
  if (left > 0 && agenda.length === 1) add(left, "Upcoming work and client priorities", status.upcoming.flatMap(item => item.ids));
  agenda.push({ minutes: 5, topic: "Agree owners and dates for each action", ids: [] });

  return { key, name: status.name, manager: status.manager, rag: status.rag, headline: status.headline, people, agenda, questions, openActions,
    watch: [...status.upcoming, ...status.risks.filter(item => !/High/.test(item.text))].slice(0, 5),
    sources: [...new Set([...questions.flatMap(item => item.ids), ...openActions.flatMap(item => item.ids), ...page])] };
}

export function briefMarkdown(brief: CallBrief): string {
  const list = (lines: Line[], empty: string) => lines.length ? lines.map(item => "- " + item.text).join("\n") : empty;
  return [
    "# Call brief · " + brief.name,
    "**Status: " + brief.rag + ".** " + brief.headline,
    "## People", brief.people.length ? brief.people.map(person => "- " + person).join("\n") : "No contacts recorded on the client page.",
    "## Agenda (30 minutes)", brief.agenda.map(item => "- " + item.minutes + " min · " + item.topic).join("\n"),
    "## Questions to ask", list(brief.questions, "No open questions recorded."),
    "## Open actions from earlier meetings", list(brief.openActions, "No open actions in the decision records."),
    "## Keep an eye on", list(brief.watch, "Nothing else is due soon."),
    "Prepared by Steerdesk from Jira and Confluence. Check before the call.",
  ].join("\n\n");
}
