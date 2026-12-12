export const snapshot = "2026-11-27T16:00:00Z";
export const stages = ["To Do", "In Progress", "In review", "Blocked", "Done"] as const;
export type Stage = typeof stages[number];
export type Transition = { status: Stage; at: string };
export type Ticket = { id: string; title: string; note: string; history: Transition[] };
export type Source = { id: string; title: string; body: string; kind: "Issue" | "Document" };

const start = Date.parse("2026-11-16T09:00:00Z");
const make = (id: number, title: string, note: string, changes: [Stage, number][]): Ticket => ({
  id: "ORB-" + id, title, note,
  history: [["To Do", 0] as [Stage, number], ...changes].map(([status, hours]) => ({
    status, at: new Date(start + hours * 3600000).toISOString(),
  })),
});

export const tickets = [
  make(101, "Build import endpoint", "CSV ingestion accepts validated billing records.", [["In Progress", 8], ["In review", 30], ["Done", 76]]),
  make(102, "Map invoice fields", "Required fields approved and mapped.", [["In Progress", 24], ["In review", 46], ["Done", 105]]),
  make(103, "Add reconciliation checks", "Checks ship with the billing preview.", [["In Progress", 34], ["In review", 58], ["In Progress", 90], ["In review", 96], ["Done", 133]]),
  make(104, "Integrate settlement sandbox", "Blocked pending FinEdge sandbox credentials. Platform Operations owns the access request.", [["In Progress", 102], ["Blocked", 178]]),
  make(105, "Run end-to-end settlement tests", "Blocked by ORB-104. Test data is prepared, but sandbox execution is pending.", [["In Progress", 112], ["Blocked", 203]]),
  make(106, "Review audit export", "Audit export awaits reviewer sign-off.", [["In Progress", 148], ["In review", 210]]),
  make(107, "Refresh billing preview", "Billing preview is in active development.", [["In Progress", 227]]),
  make(108, "Draft release notes", "Release notes are queued for sprint completion.", []),
  make(109, "Publish validation runbook", "Recovery steps are documented.", [["In Progress", 51], ["In review", 67], ["Done", 122]]),
  make(110, "Add duplicate detection", "Duplicate detection passed acceptance checks.", [["In Progress", 83], ["In review", 111], ["Done", 159]]),
  make(111, "Add export permissions", "Export permissions passed acceptance checks.", [["In Progress", 105], ["In review", 131], ["Done", 183]]),
  make(112, "Document integration limits", "Known integration boundaries are documented.", [["In Progress", 135], ["In review", 152], ["Done", 191]]),
];

export const status = (ticket: Ticket) => ticket.history.at(-1)!.status;
export const documents: Source[] = [
  { id: "DOC-01", title: "Sprint 08 brief", kind: "Document", body: "Orbit Billing is preparing a limited billing preview. The sprint goal is a validated import, reconciliation and a sandbox settlement run. The production release date has not been approved." },
  { id: "DOC-02", title: "FinEdge dependency log", kind: "Document", body: "Platform Operations owns the FinEdge sandbox credential request. No confirmed ETA is recorded. Escalation owner: Delivery Lead. ORB-104 gates ORB-105." },
  { id: "DOC-03", title: "Release readiness checklist", kind: "Document", body: "Before production, complete sandbox settlement tests, approve the audit export and record launch sign-off. Production budget and customer approval are outside this snapshot." },
];
export const sources: Source[] = [...tickets.map(ticket => ({
  id: ticket.id, title: ticket.title, body: status(ticket) + ". " + ticket.note, kind: "Issue" as const,
})), ...documents];
