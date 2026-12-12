// Builds the text Claude reads before it answers: the saved Jira snapshot, the invoice register,
// the Confluence pages and the figures Steerdesk already computes. The model gets the same facts
// the screens show, so its numbers can be checked against them.
import { jiraProjects } from "./jira-snapshot";
import { status } from "./project";
import { asOfDay, ownerLabel, ownerOf, recordsFor } from "./client-facts";
import { portfolio, portfolioDocs, portfolioDueDates, portfolioInvoiceConflicts, portfolioInvoices } from "./portfolio-logic";
import { budgetMarkdown } from "./budget";
import { portfolioWeekly, weeklyMarkdown } from "./weekly-status";
import { dataCheck } from "./data-check";
import { morningBriefing } from "./briefing";

const docId = (id: string) => "CONF-" + id;

export function claudeContext(): { text: string; ids: Set<string> } {
  const ids = new Set<string>();
  const records = recordsFor();
  const due = portfolioDueDates();
  const issues = portfolio("all").tickets.map(ticket => {
    ids.add(ticket.id);
    const record = records[ticket.id];
    return ["### " + ticket.id + " · " + (record?.title ?? ticket.title),
      "Client: " + (jiraProjects[ticket.id.split("-")[0]] ?? "Unknown") + " · Status: " + status(ticket) + " · Due: " + (due[ticket.id] ?? "none") + " · Owner: " + ownerLabel(ownerOf(ticket.id)),
      "Status history: " + ticket.history.map(step => step.at.slice(0, 10) + " " + step.status).join(", "),
      record?.description ? record.description : ""].filter(Boolean).join("\n");
  });
  const conflicts = portfolioInvoiceConflicts();
  const invoices = portfolioInvoices().map(([id, client, amount, approval]) => {
    ids.add(id);
    const issues = conflicts[id]?.length ? "\n  Conflicts: " + conflicts[id].join(" | ") : "";
    const record = records[id]?.description ? "\n  Description: " + records[id].description.replace(/\n+/g, " ") : "";
    return "- " + id + " · " + (jiraProjects[client] ?? client) + " · " + (amount === null ? "amount unavailable" : "$" + amount.toLocaleString("en-US")) + " · " + approval + issues + record;
  });
  const pages = portfolioDocs().map(page => {
    ids.add(docId(page.id));
    return "### " + docId(page.id) + " · " + page.title + "\n" + page.body;
  });
  const briefing = morningBriefing();
  const today = briefing.actions.map(action => "- " + (jiraProjects[action.project] ?? action.project) + ": " + action.title + ". " + action.why + " (source " + action.source + ")");
  const checks = dataCheck("all").map(item => "- " + item.project + " · " + item.severity + " · " + item.id + ": " + item.text + " Fix: " + item.fix);
  const weekly = portfolioWeekly().map(item => weeklyMarkdown(item));
  const text = [
    "# Steerdesk data as of " + asOfDay(),
    "All clients, people and figures are fictional demo data.",
    "## What to do today (computed by Steerdesk)", ...today,
    "## Budget and cash (computed by Steerdesk)", budgetMarkdown("all"),
    "## Weekly status drafts (computed by Steerdesk)", ...weekly,
    "## Data check findings (computed by Steerdesk)", ...checks,
    "## Invoice register (Jira project INV)", ...invoices,
    "## Jira issues", ...issues,
    "## Confluence pages (space Steerdesk Delivery)", ...pages,
  ].join("\n\n");
  return { text, ids };
}
