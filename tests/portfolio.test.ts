import assert from "node:assert/strict";
import test from "node:test";
import { portfolio, portfolioAnswer, portfolioReport, scopeFor } from "../lib/portfolio-logic";
import { jiraIssues, jiraProjects } from "../lib/jira-snapshot";

test("portfolio contains the six clients and isolates issue scope", () => {
  assert.equal(Object.keys(jiraProjects).length, 6);
  assert.equal(jiraIssues.length, 35);
  assert.equal(jiraIssues.reduce((count, issue) => count + issue.history.length - 1, 0), 53);
  assert.equal(portfolio("NA").tickets.length, 7);
  assert.ok(portfolio("AMC").tickets.every(issue => issue.id.startsWith("AMC-")));
  assert.equal(scopeFor("../../outside"), "all");
});

test("scenario answers cite records and qualify missing evidence", () => {
  assert.ok(portfolioAnswer("NA", "Why does the Northwind invoice need review?").ids.includes("INV-2"));
  assert.equal(portfolioAnswer("NA", "When will production go live?").insufficient, true);
  assert.equal(portfolioAnswer("AMC", "What links ERP cleanup and the supplier portal?").insufficient, true);
  assert.equal(portfolioAnswer("all", "Where does work spend the most time?").insufficient, true);
  assert.match(portfolioReport("NA"), /Northwind Analytics.*Delivery brief/);
});

test("offline Northwind review preserves the audited invoice discrepancy", () => {
  assert.equal(portfolioAnswer("NA", "Why does the Northwind invoice need review?").insufficient, true);
  assert.match(portfolioReport("NA"), /Billing discrepancies.*INV-2/);
  assert.match(portfolioReport("NA"), /PO-NA-2026-09/);
  assert.doesNotMatch(portfolioReport("AMC"), /PO-NA-2026-09/);
});

test("healthy Summit is isolated to the offline demonstration", () => {
  const demo = portfolio("SFG");
  assert.equal(demo.metrics.total, 6);
  assert.equal(demo.metrics.done, 6);
  const real = { at: "2026-12-01T13:39:53Z", tickets: jiraIssues, invoices: [], evidence: {} };
  assert.ok(portfolio("SFG", real).metrics.done < 6);
  assert.match(portfolioReport("SFG"), /completion is simulated/);
  assert.doesNotMatch(portfolioReport("AMC"), /completion is simulated/);
});
