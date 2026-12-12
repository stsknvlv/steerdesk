import assert from "node:assert/strict";
import test from "node:test";
import { jiraIssues, jiraSnapshot } from "../lib/jira-snapshot";
import { managerSignals, publishedDueDates, includeManagerDecisions } from "../lib/manager-signals";

test("overview marks recorded overdue only; distinct billing gaps stay visible", () => {
  const signals = managerSignals(jiraIssues, [["INV-2","NA",3970,"Needs Review"],["INV-90","",null,"Unavailable"]], publishedDueDates, jiraSnapshot);
  assert.equal(signals.filter(signal => signal.category === "Overdue").length, 5);
  assert.deepEqual(signals.filter(signal => signal.category === "Overdue").map(signal => signal.id).sort(), ["AMC-4", "BL-5", "HES-4", "NA-6", "SFG-5"]);
  assert.equal(signals.filter(signal => signal.category === "Blocked").length, 0);
  assert.equal(signals.find(signal => signal.id === "INV-90")?.category, "Billing data gap");
  const invoice = signals.find(signal => signal.id === "INV-2")!;
  assert.match(includeManagerDecisions("# Report", [{ signal: invoice, text: "Confirm the PO" }]), /INV-2.*Billing review.*Confirm the PO/);
});

test("issues without an explicit recorded due date are not marked overdue", () => {
  assert.equal(managerSignals(jiraIssues, [], {}, jiraSnapshot).length, 0);
});
