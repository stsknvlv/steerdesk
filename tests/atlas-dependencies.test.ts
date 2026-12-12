import assert from "node:assert/strict";
import test from "node:test";
import { atlasDependencies } from "../lib/atlas-dependencies";
import { buildLiveSnapshot } from "../lib/live-snapshot";
import { portfolioAnswer, portfolioReport } from "../lib/portfolio-logic";

const date = "2026-11-01T12:00:00Z";
function snapshot(inward: boolean, type: "Blocks" | "Relates" = "Blocks") {
  const link = { type: { name: type, inward: type === "Blocks" ? "is blocked by" : "relates to", outward: type === "Blocks" ? "blocks" : "relates to" },
    ...(inward ? { inwardIssue: { key: "AMC-2" } } : { outwardIssue: { key: "AMC-2" } }) };
  return buildLiveSnapshot([
    { key: "AMC-3", fields: { summary: "Portal", created: date, status: { name: "In Progress" }, issuelinks: [link] } },
    { key: "INV-9", fields: { summary: "Draft", created: date, status: { name: "In Progress" } } },
  ], new Map([["AMC-3", []]]), date);
}
test("Atlas marks a directed incoming blocker and ignores outgoing blockers and billing links", () => {
  assert.equal(atlasDependencies(snapshot(true)).state, "Blocking link recorded");
  assert.equal(atlasDependencies(snapshot(false)).state, "No blocking link recorded");
  assert.equal(atlasDependencies(snapshot(true,"Relates")).state, "No blocking link recorded");
  assert.match(atlasDependencies().text, /shared invoice does not establish/);
  assert.equal(portfolioAnswer("AMC","What links the ERP and portal?",snapshot(true)).insufficient, false);
  assert.match(portfolioReport("AMC",snapshot(true)), /Blocking link recorded/);
});
test("missing link data stays distinct from an empty list", () => {
  const live = snapshot(true);
  delete live.evidence["AMC-3"].links;
  assert.equal(atlasDependencies(live).state, "Link data unavailable");
  assert.equal(portfolioAnswer("AMC","What links the ERP and portal?",live).insufficient, true);
});
