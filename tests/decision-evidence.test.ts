import assert from "node:assert/strict";
import test from "node:test";
import { BILLING_GUIDE, billingGuide, releaseAssessment, releaseReadiness } from "../lib/decision-evidence";
import { portfolioAnswer, portfolioReport } from "../lib/portfolio-logic";
import type { LiveSnapshot } from "../lib/live-snapshot";

test("Confluence billing process is cited for billing only", () => {
  assert.ok(portfolioAnswer("NA", "Why does the Northwind invoice need review?").ids.includes(BILLING_GUIDE.id));
  assert.match(portfolioReport("NA"), /wiki\/spaces\/SD\/pages\/15269889/);
  assert.doesNotMatch(portfolioReport("NA"), /393217|spaces\/IAP/);
  const release = portfolioAnswer("NA", "When will production go live?");
  assert.equal(release.insufficient, true);
  assert.ok(release.ids.includes("NA-6"));
  assert.ok(!release.ids.includes(BILLING_GUIDE.id));
});

test("an unavailable guide and a Jira target do not establish billing process or a launch commitment", () => {
  const data: LiveSnapshot = {
    at: "2026-12-01T12:00:00Z", invoices: [], billingGuide: null,
    tickets: [{ id: "NA-6", title: "Deploy", note: "", history: [{ at: "2026-12-01T10:00:00Z", status: "Done" }] }],
    evidence: { "NA-6": { title: "Deploy", description: "Target: December. Revised date not approved.", due: "2026-12-15" } },
  };
  assert.equal(billingGuide(data), undefined);
  assert.match(releaseAssessment(data).text, /Done.*does not establish an approved launch date/);
  assert.doesNotMatch(portfolioReport("NA", data), /wiki\/spaces\/SD\/pages\/15269889/);
});

test("release checklist distinguishes recorded Jira statuses, due dates and missing items", () => {
  const release = releaseReadiness();
  assert.equal(release.scheduledDue, "2026-10-09");
  assert.equal(release.rows.find(row => row.key === "NA-5")?.issueStatus, "In Progress");
  assert.equal(release.decision, "Approval unverified");
  assert.match(portfolioReport("NA"), /Regression and reconciliation: In Progress/);
  const empty: LiveSnapshot = { at: "2026-12-01T12:00:00Z", invoices: [], tickets: [], evidence: {} };
  assert.deepEqual(releaseAssessment(empty).ids, []);
  assert.match(portfolioReport("NA", empty), /Deployment: source unavailable/);
  assert.doesNotMatch(portfolioReport("NA", empty), /browse\/NA-6/);
});
