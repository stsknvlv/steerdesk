// Data check: gaps in Jira and the Confluence client pages that make status reports unreliable,
// and a proposed RAID update that brings the client page in line with Jira. Read-only: the manager
// copies the proposed rows into Confluence.
import { jiraProjects } from "./jira-snapshot";
import type { LiveSnapshot } from "./live-snapshot";
import { status } from "./project";
import { activeRaid, asOfDay, clientFacts, daysBetween, issueKeys, ownerLabel, ownerOf, recordsFor } from "./client-facts";
import { portfolio, portfolioDueDates, portfolioInvoices, portfolioSignals } from "./portfolio-logic";

export type Finding = { project: string; area: "Jira" | "Confluence" | "Jira and Confluence" | "Billing"; severity: "Fix" | "Check"; id: string; text: string; fix: string };
export type RaidProposal = { project: string; action: "Add" | "Review"; type: string; description: string; owner: string; status: string; ids: string[] };

const STALE_DAYS = 30;

export function dataCheck(scope: string, live?: LiveSnapshot): Finding[] {
  const day = asOfDay(live);
  const due = portfolioDueDates(live);
  const records = recordsFor(live);
  const projects = Object.keys(jiraProjects).filter(key => scope === "all" || key === scope);
  return projects.flatMap(project => {
    const findings: Finding[] = [];
    const { tickets } = portfolio(project, live);
    const facts = clientFacts(project, live);
    const page = facts.pageId ?? project;
    for (const ticket of tickets.filter(item => status(item) !== "Done")) {
      const description = records[ticket.id]?.description ?? "";
      if (!due[ticket.id]) findings.push({ project, area: "Jira", severity: "Fix", id: ticket.id, text: ticket.title + " is open without a due date.", fix: "Agree a date with the owner and set it in Jira, or move the issue to the backlog." });
      if (!ownerOf(ticket.id, live)) findings.push({ project, area: "Jira", severity: "Fix", id: ticket.id, text: ticket.title + " has no recorded owner.", fix: "Name the accountable person in the issue." });
      if (!/review criteria|acceptance/i.test(description)) findings.push({ project, area: "Jira", severity: "Check", id: ticket.id, text: ticket.title + " has no acceptance or review criteria.", fix: "Add what done means and who accepts it." });
      const last = ticket.history.at(-1)!;
      if (status(ticket) !== "To Do" && daysBetween(last.at, day) > STALE_DAYS) findings.push({ project, area: "Jira", severity: "Check", id: ticket.id,
        text: ticket.title + " has been " + status(ticket) + " for " + daysBetween(last.at, day) + " days without a status change.", fix: "Ask the owner whether the status is still true." });
    }
    for (const [field, value] of Object.entries(facts.engagement)) if (/not assigned|not recorded/i.test(value))
      findings.push({ project, area: "Confluence", severity: "Fix", id: page, text: field[0].toUpperCase() + field.slice(1) + ": " + value + ".", fix: "Name the person on the client page." });
    for (const row of facts.milestones) {
      const ticket = tickets.find(item => item.id === row.issue);
      if (!ticket) continue;
      const jira = status(ticket);
      const says = /^complete/i.test(row.plan) || /accepted/i.test(row.plan) ? "Done" : /^not started/i.test(row.plan) ? "To Do" : /^in progress/i.test(row.plan) ? "In Progress" : "";
      if (says && says !== jira && !(says === "In Progress" && jira !== "Done" && jira !== "To Do")) findings.push({ project, area: "Jira and Confluence", severity: "Fix", id: row.issue,
        text: "The client page says " + row.name + " is " + row.plan.split(".")[0].toLowerCase() + ", but Jira says " + jira + ".", fix: "Correct whichever source is out of date." });
    }
    for (const row of facts.raid.filter(activeRaid)) {
      const keys = issueKeys(row.description).filter(id => tickets.some(item => item.id === id));
      if (keys.length && keys.every(id => status(tickets.find(item => item.id === id)!) === "Done")) findings.push({ project, area: "Jira and Confluence", severity: "Check", id: page,
        text: "RAID item is still " + row.status + ", but its work is Done in Jira (" + keys.join(", ") + "): " + row.description, fix: "Close the RAID item or record what is still open." });
    }
    for (const [id, , , approval] of portfolioInvoices(live).filter(row => row[1] === project)) {
      const payment = records[id]?.due;
      if (payment && payment < day) findings.push({ project, area: "Billing", severity: /review|conflict/i.test(approval) ? "Fix" : "Check", id,
        text: "Still a draft (" + approval + ") " + daysBetween(payment, day) + " days after its planned payment date " + payment + ".", fix: "Resolve the open points or ask Finance to approve and send it." });
    }
    for (const item of raidProposal(project, live).filter(row => row.action === "Add")) findings.push({ project, area: "Jira and Confluence", severity: "Fix", id: item.ids[0],
      text: "Jira shows a problem the RAID log does not mention: " + item.description, fix: "Add it to the RAID table on the client page (see the proposed update)." });
    return findings;
  });
}

export function raidProposal(project: string, live?: LiveSnapshot): RaidProposal[] {
  const facts = clientFacts(project, live);
  // Only the RAID table counts: a mention in the decision log does not track the problem.
  const pageText = facts.raid.map(row => row.description).join("\n");
  const due = portfolioDueDates(live);
  const { tickets } = portfolio(project, live);
  const proposals: RaidProposal[] = [];
  for (const signal of portfolioSignals(project, live)) {
    if (new RegExp("\\b" + signal.id + "\\b").test(pageText)) continue;
    const owner = ownerLabel(ownerOf(signal.id, live));
    if (signal.category === "Overdue") proposals.push({ project, action: "Add", type: "Issue", description: signal.id + " " + signal.title + " is past its due date (" + due[signal.id] + ").", owner, status: "Open", ids: [signal.id] });
    else if (signal.category === "Blocked") proposals.push({ project, action: "Add", type: "Issue", description: signal.id + " " + signal.title + " is blocked in Jira.", owner, status: "High", ids: [signal.id] });
    else proposals.push({ project, action: "Add", type: "Issue", description: signal.id + ": " + signal.message, owner: "Finance", status: "Open", ids: [signal.id] });
  }
  for (const row of facts.raid.filter(activeRaid)) {
    const keys = issueKeys(row.description).filter(id => tickets.some(item => item.id === id));
    if (keys.length && keys.every(id => status(tickets.find(item => item.id === id)!) === "Done"))
      proposals.push({ project, action: "Review", type: row.type, description: row.description, owner: row.owner, status: "Close?", ids: keys });
  }
  return proposals;
}

export function raidMarkdown(project: string, live?: LiveSnapshot): string {
  const rows = raidProposal(project, live);
  if (!rows.length) return "";
  return ["| Change | Type | Description | Owner | Status |", "| --- | --- | --- | --- | --- |",
    ...rows.map(row => "| " + [row.action, row.type, row.description, row.owner, row.status].map(cell => cell.replace(/\|/g, "/")).join(" | ") + " |")].join("\n");
}
