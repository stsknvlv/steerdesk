import assert from "node:assert/strict";
import test from "node:test";
import { answer, report } from "../lib/delivery";
import { analyze, median } from "../lib/metrics";
import { sources, tickets } from "../lib/project";

test("median handles empty, odd and even samples", () => {
  assert.equal(median([]), null);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1]), 2.5);
});

test("snapshot metrics use closed visits and include repeated reviews", () => {
  const result = analyze(tickets);
  assert.equal(result.total, 12);
  assert.equal(result.done, 7);
  assert.equal(result.blocked.length, 2);
  assert.equal(result.cycle, 76);
  const review = result.flow.find(row => row.stage === "In review");
  assert.equal(review?.visits, 8);
  assert.equal(review?.medianHours, 47);
  assert.deepEqual(review?.current, [{ id: "ORB-106", hours: 61 }]);
  assert.equal(result.bottleneck?.stage, "In review");
});

test("cutoff excludes later events and empty projects are safe", () => {
  const result = analyze(tickets, "2026-11-16T10:00:00Z");
  assert.equal(result.done, 0);
  assert.equal(result.flow[0].current.length, 12);
  assert.equal(analyze([]).cycle, null);
});

test("assistant cites existing records and flags missing evidence", () => {
  const blocker = answer("What is blocking settlement?");
  assert.equal(blocker.insufficient, false);
  assert.deepEqual(blocker.ids, ["ORB-104", "ORB-105", "DOC-02"]);
  assert.ok(answer("Where does work spend the most time?").ids.every(id => sources.some(source => source.id === id)));
  assert.equal(answer("When will production go live?").insufficient, true);
  assert.equal(answer("What is the weather?").insufficient, true);
});

test("report uses computed totals and includes decision evidence", () => {
  assert.match(report(), /7 of 12 issues/);
  assert.match(report(), /ORB-104, ORB-105, DOC-02/);
});
