import { analyze } from "./metrics";
import { sources, tickets } from "./project";

export type Answer = { text: string; ids: string[]; insufficient: boolean; followUp?: string; engine: string };
export const prompts = ["What is blocking settlement?", "Where does work spend the most time?", "When will production go live?"];
export function answer(question: string): Answer {
  const q = question.toLowerCase();
  const result = { engine: "Local demo", insufficient: false };
  if (/\b(budget|cost|capacity|incident|github|pr|customer approval|production|launch|eta|when|who will|why did)\b/.test(q)) {
    const timing = /production|launch|eta|when/.test(q);
    return { ...result, insufficient: true, ids: timing ? ["DOC-01", "DOC-02", "DOC-03"] : [],
      text: timing ? "The available sources do not establish a production launch date or a confirmed sandbox ETA." : "The selected project sources do not establish the requested information.",
      followUp: timing ? "Can the Delivery Lead confirm an approved launch date or the next date decision?" : "Which project record contains the missing information?" };
  }
  const issue = q.match(/\borb-\d+\b/);
  if (issue) {
    const source = sources.find(item => item.id.toLowerCase() === issue[0]);
    if (source) return { ...result, ids: [source.id], text: source.title + ". " + source.body };
  }
  if (/block|settlement|finedge|sandbox|risk/.test(q)) return { ...result, ids: ["ORB-104", "ORB-105", "DOC-02"],
    text: "Settlement testing is blocked. ORB-104 is waiting on FinEdge sandbox credentials and gates ORB-105. Platform Operations owns the access request. The dependency log records no confirmed ETA." };
  if (/bottleneck|spend|time|review|slow/.test(q)) {
    const row = analyze(tickets).bottleneck!;
    return { ...result, ids: tickets.filter(ticket => ticket.history.some((event, i) => event.status === row.stage && i < ticket.history.length - 1)).map(ticket => ticket.id),
      text: row.stage + " has the longest observed median among active stages with at least three completed visits: " + row.medianHours + " hours across " + row.visits + " visits. This measures time in status, including wait time." };
  }
  if (/goal|scope|brief|readiness|checklist/.test(q)) return { ...result, ids: ["DOC-01","DOC-03"],
    text: "Sprint 08 targets a validated import, reconciliation and a sandbox settlement run. Production readiness also requires audit export approval and launch sign-off." };
  return { ...result, insufficient: true, ids: [], text: "There is insufficient evidence to answer this question from the local demo. Try a suggested question or ask about a specific issue.",
    followUp: "Which issue or delivery decision should we look at?" };
}

export function report() {
  const m = analyze(tickets);
  return [
    "# Orbit Billing | Sprint 08 delivery brief", "Snapshot: 27 November 2026, 16:00 UTC (synthetic)",
    "## Executive summary", m.done + " of " + m.total + " issues are Done. Median cycle time is " + m.cycle + " elapsed hours (" + m.cycleCount + " completed issues).",
    "## Delivery risk", "FinEdge sandbox credentials are pending. ORB-104 blocks ORB-105. Platform Operations owns the request. No confirmed ETA is available. [ORB-104, ORB-105, DOC-02]",
    "## Flow", "The longest observed active-stage median is " + m.bottleneck?.stage + " at " + m.bottleneck?.medianHours + " hours (" + m.bottleneck?.visits + " completed visits). Review time includes waiting.",
    "## Decisions and next actions", "Ask Platform Operations for the next update, agree on a review owner for ORB-106, and confirm readiness after the sandbox run. Production launch remains unconfirmed. [ORB-106, DOC-01, DOC-03]",
    "## Source coverage", tickets.map(ticket => ticket.id).join(", ") + ", DOC-01, DOC-02, DOC-03",
  ].join("\n\n");
}
