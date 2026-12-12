import test from "node:test";
import assert from "node:assert/strict";
import { invoiceConflicts } from "../lib/invoice-conflicts";

test("the Northwind discrepancy keeps both Jira values visible", () => {
  const flags = invoiceConflicts("Hourly (T&M) with 50-hour period cap. Required PO number is missing.", "Needs Review", {approval:"Ready for Approval",cap:60,po:"PO-NA-2026-09"});
  assert.equal(flags.length, 3);
  assert.match(flags.join(" "), /Needs Review.*Ready for Approval.*50-hour.*60 hours.*PO-NA-2026-09/);
  assert.deepEqual(invoiceConflicts("", "Ready to Approve", {approval:"Ready for Approval"}), []);
});
