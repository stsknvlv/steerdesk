// Facts about each client that several manager tools share: the Confluence client page
// (engagement, milestones, decision log, RAID) and the owner recorded in each Jira issue.
// Everything is read from the same sources the app shows, offline or after a refresh.
import { jiraProjects, jiraSnapshot } from "./jira-snapshot";
import { reviewedEvidence } from "./reviewed-evidence";
import { docId, type DocPage } from "./confluence";
import { confluenceSnapshot } from "./confluence-snapshot";
import type { LiveSnapshot } from "./live-snapshot";

export type DecisionRow = { date: string; decision: string; state: string; record: string };
export type RaidRow = { type: string; description: string; owner: string; status: string };
export type MilestoneRow = { name: string; issue: string; value: string; plan: string };
export type ClientFacts = {
  key: string; name: string; page?: DocPage; pageId?: string;
  engagement: Record<string, string>;
  decisions: DecisionRow[]; raid: RaidRow[]; milestones: MilestoneRow[];
};
export type Owner = { name: string; role: string };

export const asOfDay = (live?: LiveSnapshot) => (live?.at ?? jiraSnapshot).slice(0, 10);
export const recordsFor = (live?: LiveSnapshot): Record<string, { title: string; description: string; due: string | null }> =>
  live?.evidence ?? reviewedEvidence;
const docsFor = (live?: LiveSnapshot): DocPage[] => live ? live.docs ?? [] : confluenceSnapshot;

export const issueKeys = (text: string) => [...new Set(text.match(/\b[A-Z]{2,5}-\d+\b/g) ?? [])];
const clean = (text: string) => text.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();

// Markdown table that follows a "## <heading>" line, as produced by the Confluence reader.
export function tableAfter(body: string, heading: string): Record<string, string>[] {
  const lines = body.replace(/\r/g, "").split("\n");
  const start = lines.findIndex(line => new RegExp("^#{1,6}\\s+" + heading + "\\s*$", "i").test(line.trim()));
  if (start < 0) return [];
  const rows: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const trimmed = line.trim();
    if (/^#{1,6}\s/.test(trimmed)) break;
    if (trimmed.startsWith("|")) rows.push(trimmed);
    else if (rows.length && trimmed) break;
  }
  if (rows.length < 2) return [];
  const cells = (row: string) => row.replace(/^\|\s*|\s*\|$/g, "").split(/\s*\|\s*/).map(clean);
  const head = cells(rows[0]).map(cell => cell.toLowerCase());
  return rows.slice(2).map(row => Object.fromEntries(cells(row).map((cell, index) => [head[index] ?? String(index), cell])));
}

// "* **Delivery manager:** Hannah Brooks" lines under the Engagement heading.
export function engagementFields(body: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const match of body.matchAll(/^\s*[*-]\s+\*\*([^:*]+):\*\*\s*(.+)$/gm)) fields[match[1].trim().toLowerCase()] = clean(match[2]);
  return fields;
}

export function clientFacts(key: string, live?: LiveSnapshot): ClientFacts {
  const page = docsFor(live).find(doc => doc.kind === "client" && doc.project === key);
  const body = page?.body ?? "";
  return {
    key, name: jiraProjects[key] ?? key, page, pageId: page ? docId(page.id) : undefined,
    engagement: engagementFields(body),
    decisions: tableAfter(body, "Decision log").map(row => ({ date: row.date ?? "", decision: row.decision ?? "", state: row.state ?? "", record: row.record ?? "" })),
    raid: tableAfter(body, "Risks, issues and dependencies").map(row => ({ type: row.type ?? "", description: row.description ?? "", owner: row.owner ?? "", status: row.status ?? "" })),
    milestones: tableAfter(body, "Milestones").map(row => ({ name: row.milestone ?? "", issue: row.jira ?? "", value: row.value ?? "", plan: row.plan ?? row.status ?? "" })),
  };
}

// Client-page records for the scenario's other decision pages (go/no-go notes and similar).
export const decisionRecords = (key: string, live?: LiveSnapshot) => docsFor(live).filter(doc => doc.kind === "record" && doc.project === key);

// Confluence pages named in a decision log cell, such as "Northwind release go/no-go notes".
export const pagesNamedIn = (text: string, live?: LiveSnapshot) => docsFor(live).filter(doc => doc.kind === "record" && text.includes(doc.title)).map(doc => docId(doc.id));
// Sources for a decision row: issue keys it mentions and the record page it names.
export const decisionSources = (row: DecisionRow, live?: LiveSnapshot) => [...issueKeys(row.decision + " " + row.record), ...pagesNamedIn(row.record, live)];

export const openDecision = (row: DecisionRow) => !/^decided$/i.test(row.state.trim());
export const activeRaid = (row: RaidRow) => !/^(closed|done|resolved)$/i.test(row.status.trim());

// Owner written in the Jira description as "Fictional owner: Name (Role)".
export function ownerOf(id: string, live?: LiveSnapshot): Owner | undefined {
  const text = recordsFor(live)[id]?.description ?? "";
  const match = text.match(/Fictional owner:\s*([^(\n]+?)\s*\(([^)]+)\)/);
  if (match) return { name: match[1].trim(), role: match[2].trim() };
  const role = text.match(/Accountable role for this scenario:\**\s*([^\n]+)/)?.[1]?.replace(/\*\*/g, "").trim();
  return role ? { name: "", role } : undefined;
}
export const ownerLabel = (owner?: Owner) => owner ? (owner.name ? owner.name + " (" + owner.role + ")" : owner.role) : "Owner not recorded";

// Billing contact and other "**Field:** value" lines from the X-1 billing rules issue.
export function billingRules(key: string, live?: LiveSnapshot): Record<string, string> {
  return engagementFields((recordsFor(live)[key + "-1"]?.description ?? "").replace(/^\*\*/gm, "* **"));
}

// Calendar days between two ISO dates (b - a).
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400000);
export const addDays = (day: string, days: number) => new Date(Date.parse(day.slice(0, 10)) + days * 86400000).toISOString().slice(0, 10);
