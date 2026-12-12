import { status, type Ticket } from "./project";
import type { InvoiceRow } from "./live-snapshot";

export const publishedDueDates: Record<string, string> = {
  "AMC-4": "2026-10-07",
  "AMC-5": "2026-12-09",
  "BL-5": "2026-10-07",
  "BL-6": "2026-12-14",
  "CPRG-5": "2026-12-04",
  "CPRG-6": "2026-12-10",
  "HES-4": "2026-10-06",
  "HES-5": "2026-12-18",
  "NA-6": "2026-10-09",
  "NA-7": "2026-12-11",
  "SFG-5": "2026-10-05",
  "SFG-6": "2026-12-04"
};

export type Signal = { id: string; project: string; category: "Overdue" | "Blocked" | "Billing review" | "Billing data gap" | "Release review" | "Dependency review"; title: string; message: string };
export type ManagerDecision = { signal: Signal; text: string };

export function managerSignals(tickets: Ticket[], invoices: InvoiceRow[], dueDates: Record<string, string | null>, asOf: string): Signal[] {
  const day = asOf.slice(0, 10);
  return [
    ...tickets.flatMap((ticket): Signal[] => {
      const current = status(ticket);
      const due = dueDates[ticket.id];
      if (current === "Done") return [];
      const project = ticket.id.split("-")[0];
      if (current === "Blocked") return [{ id: ticket.id, project, category: "Blocked", title: ticket.title, message: "Jira records this issue as Blocked." }];
      if (due && /^\d{4}-\d{2}-\d{2}$/.test(due) && due < day) {
        return [{ id: ticket.id, project, category: "Overdue", title: ticket.title, message: "The recorded due date (" + due + ") has passed. Confirm the current plan with the owner." }];
      }
      return [];
    }),
    ...invoices.flatMap(([id, project, amount, approval]): Signal[] => {
      const source = { id, project, title: "Draft invoice " + id };
      if (amount === null || !project || !approval || approval.toLowerCase() === "unavailable") {
        return [{ ...source, category: "Billing data gap", message: "The imported record lacks a usable amount, project or approval state." }];
      }
      if (/^conflicting fields/i.test(approval)) {
        return [{ ...source, category: "Billing data gap", message: "Jira fields and the invoice description disagree. Confirm the source values before approving." }];
      }
      if (/^needs review$/i.test(approval.trim())) {
        return [{ ...source, category: "Billing review", message: "The invoice register records this draft as Needs Review." }];
      }
      return [];
    }),
  ];
}

export function includeManagerDecisions(report: string, decisions: ManagerDecision[]): string {
  if (!decisions.length) return report;
  const notes = "## Manager review notes\n\n" + decisions.map(({ signal, text }) =>
    "- [" + signal.id + "](https://stsknvlv.atlassian.net/browse/" + signal.id + ") · " + signal.category + " — " +
    text.replace(/\s+/g, " ").replace(/[<>]/g, "").replace(/[\\\x60*_{}\[\]()!|]/g, "\\$&")).join("\n");
  const nextSection = report.indexOf("\n\n## Open work");
  return nextSection < 0 ? report + "\n\n" + notes : report.slice(0, nextSection) + "\n\n" + notes + report.slice(nextSection);
}
