import { invoiceConflicts } from "./invoice-conflicts";
import type { JiraLink } from "./atlas-dependencies";
import type { BillingCheck } from "./northwind-billing";
import type { BillingGuide } from "./decision-evidence";
import type { Stage, Ticket } from "./project";
import type { DocPage } from "./confluence";

export type InvoiceRow = readonly [string, string, number | null, string];
export type Evidence = { title: string; description: string; display?: string; due: string | null; links?: JiraLink[] };
export type LiveSnapshot = { at: string; tickets: Ticket[]; invoices: InvoiceRow[]; evidence: Record<string, Evidence>; billingGuide?: BillingGuide | null; docs?: DocPage[] | null; northwindBilling?: BillingCheck | null; conflicts?: Record<string, string[]> };
type RemoteLink = { type?: { name?: string; inward?: string; outward?: string }; inwardIssue?: { key?: string }; outwardIssue?: { key?: string } };
export type RemoteIssue = { key: string; fields: { summary: string; created: string; description?: unknown; status: { name: string }; duedate?: string | null; issuelinks?: RemoteLink[] | null; customfield_10198?: { value?: string } | null; customfield_10098?: number | null; customfield_10131?: string | null } };
export type RemoteChange = { created: string; items: { field: string; fromString: string; toString: string }[] };

function stage(value: string): Stage {
  switch (value.trim().toLowerCase()) {
    case "to do": case "backlog": return "To Do";
    case "in progress": return "In Progress";
    case "in review": return "In review";
    case "blocked": return "Blocked";
    case "done": return "Done";
    default: throw new Error("Unmapped Jira status");
  }
}

export function plain(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  const node = value as { type?: string; text?: string; content?: unknown[] };
  if (node.type === "hardBreak") return "\n";
  if (node.type === "text") return node.text ?? "";
  const body = (node.content ?? []).map(plain).join("");
  return ["paragraph", "heading", "listItem", "tableRow"].includes(node.type ?? "") ? body + "\n" : body;
}

// Display-only copy of a Jira description with headings, bold text, lists and links kept as light Markdown.
// Business rules keep reading `plain`, so their parsing does not depend on formatting.
type AdfNode = { type?: string; text?: string; content?: unknown[]; marks?: { type?: string; attrs?: { href?: string } }[];
  attrs?: { level?: number; href?: string; text?: string; timestamp?: string | number; state?: string; order?: number } };
const cellText = (cell: unknown) => markdown(cell).replace(/\s*\n+\s*/g, " ").replace(/\|/g, "/").trim();
export function markdown(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  const node = value as AdfNode;
  const inner = () => (node.content ?? []).map(markdown).join("");
  const items = () => (node.content ?? []) as AdfNode[];
  switch (node.type) {
    case "status": return node.attrs?.text ?? "";
    case "date": {
      const time = Number(node.attrs?.timestamp);
      return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 10) : "";
    }
    case "mention": case "emoji": case "inlineCard": return node.attrs?.text ?? "";
    case "panel": case "blockquote":
      return inner().trim().split("\n").map(line => line.trim() ? "> " + line : ">").join("\n") + "\n\n";
    case "decisionList": return items().map(item => "* " + (item.attrs?.state === "DECIDED" ? "Decided: " : "Open: ") + markdown(item).trim().replace(/\n+/g, " ")).join("\n") + "\n\n";
    case "taskList": return items().map(item => "* " + (item.attrs?.state === "DONE" ? "Done: " : "To do: ") + markdown(item).trim().replace(/\n+/g, " ")).join("\n") + "\n\n";
    case "decisionItem": case "taskItem": return inner();
    case "table": {
      const rows = items().map(row => ((row.content ?? []) as AdfNode[]));
      if (!rows.length) return "";
      // A table with a header row becomes a Markdown table; a key-value table becomes a list.
      if (rows[0].every(cell => cell.type === "tableHeader")) {
        const line = (cells: AdfNode[]) => "| " + cells.map(cellText).join(" | ") + " |";
        return [line(rows[0]), "| " + rows[0].map(() => "---").join(" | ") + " |", ...rows.slice(1).map(line)].join("\n") + "\n\n";
      }
      return rows.map(cells => "* " + (cells.length > 1 ? "**" + cellText(cells[0]) + ":** " + cells.slice(1).map(cellText).join(" · ") : cellText(cells[0]))).join("\n") + "\n\n";
    }
    case "orderedList": return items().map((item, index) => ((node.attrs?.order ?? 1) + index) + ". " + markdown(item).trim().replace(/\n+/g, " ")).join("\n") + "\n\n";
    case "text": {
      let text = node.text ?? "";
      const marks = node.marks ?? [];
      if (marks.some(mark => mark.type === "strong") && text.trim()) text = "**" + text + "**";
      const link = marks.find(mark => mark.type === "link")?.attrs?.href;
      if (link && /^https?:\/\//.test(link)) text = "[" + text + "](" + link + ")";
      return text;
    }
    case "hardBreak": return "\n";
    case "paragraph": return inner() + "\n\n";
    case "heading": return "#".repeat(Math.min(Math.max(node.attrs?.level ?? 2, 1), 6)) + " " + inner() + "\n\n";
    case "bulletList": return (node.content ?? []).map(item => "* " + markdown(item).trim().replace(/\n+/g, " ")).join("\n") + "\n\n";
    case "listItem": return (node.content ?? []).map(markdown).join(" ");
    default: return inner();
  }
}

export function buildLiveSnapshot(issues: RemoteIssue[], histories: Map<string, RemoteChange[]>, at: string): LiveSnapshot {
  const evidence: LiveSnapshot["evidence"] = {};
  const tickets: Ticket[] = [];
  const invoices: InvoiceRow[] = [];
  const conflicts: Record<string, string[]> = {};
  const keys = new Set<string>();
  for (const issue of issues) {
    if (!/^[A-Z]+-\d+$/.test(issue.key) || keys.has(issue.key)) throw new Error("Unexpected Jira issue key");
    keys.add(issue.key);
    const { summary, description, duedate, created, status, issuelinks } = issue.fields;
    const text = plain(description).trim();
    const links = Array.isArray(issuelinks) ? issuelinks.flatMap(link => {
      const key = link.inwardIssue?.key ?? link.outwardIssue?.key;
      const relation = link.inwardIssue ? link.type?.inward : link.type?.outward;
      return key && /^[A-Z]+-\d+$/.test(key) && relation && link.type?.name
        ? [{ type: link.type.name, relation, issue: key }] : [];
    }) : undefined;
    evidence[issue.key] = { title: summary, description: text, display: markdown(description).trim() || undefined, due: duedate ?? null,
      links: links?.length === issuelinks?.length ? links : undefined };
    if (issue.key.startsWith("INV-")) {
      const client = text.match(/^\s*(?:\*\*)?Source Jira project:(?:\*\*)?\s*([A-Z]+)\s*$/m)?.[1] ?? "";
      const amount = text.match(/^\s*(?:\*\*)?Draft amount:(?:\*\*)?\s*\$([\d,]+(?:\.\d{2})?)\s*$/m)?.[1];
      const approval = text.match(/^\s*(?:\*\*)?Invoice status:(?:\*\*)?\s*(.+)$/m)?.[1]?.trim() ?? "Unavailable";
      const discrepancy = invoiceConflicts(text, approval, {
        approval: issue.fields.customfield_10198?.value,
        cap: issue.fields.customfield_10098,
        po: issue.fields.customfield_10131,
      });
      if (discrepancy.length) conflicts[issue.key] = discrepancy;
      invoices.push([issue.key, client, amount ? Number(amount.replaceAll(",", "")) : null, discrepancy.length ? "Conflicting fields · Review required" : approval]);
      continue;
    }
    const changes = histories.get(issue.key);
    if (!changes) throw new Error("Missing Jira changelog");
    const transitions = changes.flatMap(change => change.items.filter(item => item.field === "status")
      .map(item => ({ from: stage(item.fromString), status: stage(item.toString), at: new Date(change.created).toISOString() })));
    const current = stage(status.name);
    const history = [{ status: transitions[0]?.from ?? current, at: new Date(created).toISOString() }];
    for (const transition of transitions) {
      if (history.at(-1)?.status !== transition.from || history.at(-1)!.at > transition.at) throw new Error("Discontinuous Jira changelog");
      history.push({ status: transition.status, at: transition.at });
    }
    if (history.at(-1)?.status !== current) throw new Error("Jira status changed during refresh");
    tickets.push({ id: issue.key, title: summary, note: "", history });
  }
  if (!invoices.length) throw new Error("Jira invoice register is missing");
  return { at, tickets, invoices, evidence, conflicts };
}
