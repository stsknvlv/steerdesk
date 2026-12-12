import assert from "node:assert/strict";
import test from "node:test";
import { PORTAL_CRITERIA_PAGE_ID, PROCEDURE_PAGE_ID, RELEASE_NOTES_PAGE_ID, classifyPages, docId, docsForScope } from "../lib/confluence";
import { confluenceSnapshot } from "../lib/confluence-snapshot";
import { portfolioAnswer, portfolioDocs, portfolioReport } from "../lib/portfolio-logic";
import { BILLING_GUIDE } from "../lib/decision-evidence";
import { jiraIssues } from "../lib/jira-snapshot";
import type { LiveSnapshot } from "../lib/live-snapshot";

test("the offline space covers every client and replaces the old prototype page", () => {
  for (const project of ["AMC", "BL", "CPRG", "HES", "NA", "SFG"]) {
    assert.ok(confluenceSnapshot.some(doc => doc.kind === "client" && doc.project === project), project);
  }
  assert.equal(BILLING_GUIDE.id, docId(PROCEDURE_PAGE_ID));
  assert.ok(confluenceSnapshot.every(doc => doc.url.includes("/spaces/SD/") && !doc.id.includes("393217")));
  assert.ok(confluenceSnapshot.every(doc => !/\*\*\*|<\/?[a-z]+>/.test(doc.body)), "bodies are clean Markdown");
});

test("project scope shows its own pages and the shared procedure", () => {
  const northwind = docsForScope(confluenceSnapshot, "NA");
  assert.deepEqual(new Set(northwind.map(doc => doc.project ?? "shared")), new Set(["NA", "shared"]));
  assert.ok(northwind.some(doc => doc.id === RELEASE_NOTES_PAGE_ID));
  assert.ok(!northwind.some(doc => doc.kind === "home"));
  assert.equal(docsForScope(confluenceSnapshot, "all")[0].kind, "home");
});

test("pages created later inherit the client of their parent page", () => {
  const [page] = classifyPages([{ id: "999", title: "New risk review", parentId: "15302657", body: "" }]);
  assert.equal(page.project, "NA");
  assert.equal(page.kind, "record");
});

test("release and dependency answers cite the Confluence record without changing the verdict", () => {
  const release = portfolioAnswer("NA", "Is the project ready to launch?");
  assert.ok(release.ids.includes(docId(RELEASE_NOTES_PAGE_ID)));
  assert.match(release.text, /no go-live date is approved/);
  assert.equal(release.insufficient, true);
  const atlas = portfolioAnswer("AMC", "Is the portal waiting for ERP cleanup?");
  assert.ok(atlas.ids.includes(docId(PORTAL_CRITERIA_PAGE_ID)));
  assert.match(atlas.text, /still a draft/);
});

test("an unavailable Confluence space during a refresh removes the citations instead of guessing", () => {
  const live: LiveSnapshot = { at: "2026-12-02T10:00:00Z", tickets: jiraIssues, invoices: [], evidence: {}, docs: null };
  assert.deepEqual(portfolioDocs(live), []);
  const release = portfolioAnswer("NA", "Is the project ready to launch?", live);
  assert.ok(!release.ids.some(id => id.startsWith("CONF-")));
  assert.match(portfolioReport("NA", live), /Confluence pages are unavailable for this refresh/);
});

test("the report lists the project's Confluence records", () => {
  const report = portfolioReport("AMC");
  assert.match(report, /## Confluence records/);
  assert.match(report, /\[Supplier portal acceptance criteria\]\(https:\/\/stsknvlv\.atlassian\.net\/wiki\/spaces\/SD\/pages\/15466497\)/);
  assert.doesNotMatch(report, /Northwind release go\/no-go notes/);
});
