import assert from "node:assert/strict";
import test from "node:test";
import { checkNorthwindBilling, billingSummary, type WorkEntry } from "../lib/northwind-billing";

const rules = "Rates (USD/hour): Senior Developer 110, Developer 90, QA Engineer 70, Business Analyst 95. No rate is agreed for DevOps Engineer.\nHour cap: 50 hours per billing period.\nRounding: to the nearest 0.25 hour.\nPO number: required on every invoice (not received yet).\nBilling period in this example: 2026-09-07 to 2026-09-25.";
const entry = (issue: string, day: string, hours: number, role: string): WorkEntry =>
  ({ issue, started: day + "T10:00:00+0300", seconds: hours * 3600, description: "Demo name (" + role + "): delivery work" });
const duplicate = entry("NA-3","2026-09-10",8,"Developer");
const records = [
  entry("NA-2","2026-09-08",8,"Senior Developer"), entry("NA-2","2026-09-08",6,"Business Analyst"),
  duplicate, duplicate, entry("NA-3","2026-09-15",6,"Senior Developer"),
  entry("NA-4","2026-09-16",8,"Developer"), entry("NA-5","2026-09-17",4,"DevOps Engineer"),
  entry("NA-5","2026-09-18",6,"QA Engineer"), entry("NA-3","2026-10-06",1,"Developer"),
];
test("Northwind separates potential duplicates, unrated hours and draft reconciliation", () => {
  const result = checkNorthwindBilling(rules, records, 3970)!;
  assert.deepEqual([result.rawHours,result.reviewedHours,result.ratedHours,result.modeledUsd,result.differenceUsd], [54,46,42,3970,0]);
  assert.equal(result.missingPo, true);
  assert.match(billingSummary(result), /within the 50-hour cap/);
  assert.match(billingSummary(checkNorthwindBilling(rules, records, 4000)!), /differs.*30\.00/);
});
test("missing rules, missing entries and unspecified rounding stay explicit", () => {
  assert.equal(checkNorthwindBilling("", records, 3970), null);
  assert.equal(checkNorthwindBilling(rules, [], 3970), null);
  const result = checkNorthwindBilling(rules, [entry("NA-3","2026-09-10",1.1,"Developer")], null)!;
  assert.equal(result.unpricedHours, 1.1);
  assert.equal(result.differenceUsd, null);
});
