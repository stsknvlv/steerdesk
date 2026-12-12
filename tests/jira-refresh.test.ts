import assert from "node:assert/strict";
import test from "node:test";
import { buildLiveSnapshot } from "../lib/live-snapshot";
import { portfolioAnswer, portfolioReport } from "../lib/portfolio-logic";

const created = "2026-09-01T10:00:00Z";
const transitionAt = "2026-09-04T10:00:00Z";
const records = [
  { key: "NA-6", fields: { summary: "Deployment", created, status: { name: "Done" } } },
  { key: "INV-2", fields: { summary: "Draft", created, status: { name: "In Progress" },
    description: { type: "doc", content: ["Source Jira project: NA", "Draft amount: $4,123.50", "Invoice status: Needs Review"].map(text => ({ type: "paragraph", content: [{ type: "text", text }] })) } } },
];
const histories = new Map([["NA-6", [{ created: transitionAt, items: [{ field: "status", fromString: "To Do", toString: "Done" }] }]]]);
test("Jira refresh replaces statuses and invoice values without replaying old scenario claims", () => {
  const snapshot = buildLiveSnapshot(records, histories, transitionAt);
  assert.deepEqual(snapshot.invoices[0], ["INV-2", "NA", 4123.5, "Needs Review"]);
  assert.match(portfolioAnswer("NA", "Show done", snapshot).text, /NA-6/);
  assert.ok(portfolioAnswer("NA", "When will production go live?", snapshot).insufficient);
  assert.match(portfolioReport("NA", snapshot), /1 of 1 issues are Done/);
  assert.doesNotMatch(portfolioReport("NA", snapshot), /54 hours/);
});
test("incomplete history cannot replace a working snapshot", () => {
  assert.throws(() => buildLiveSnapshot(records, new Map(), transitionAt), /Missing Jira changelog/);
});
