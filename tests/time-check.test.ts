import assert from "node:assert/strict";
import test from "node:test";
import { formatDuration, taskSummary, timeCheckReport, weeklySummary, type Run } from "../lib/time-check";

const run = (task: string, mode: Run["mode"], seconds: number, missed = false): Run => ({ task, mode, seconds, missed, at: "2026-12-02T10:00:00Z" });

test("averages and savings come only from recorded runs", () => {
  const runs = [run("invoice", "manual", 600), run("invoice", "manual", 720, true), run("invoice", "steerdesk", 180)];
  const summary = taskSummary(runs, "invoice");
  assert.equal(summary.manualAvg, 660);
  assert.equal(summary.savedPerRun, 480);
  assert.equal(summary.missedManual, 1);
  assert.equal(taskSummary(runs, "release").savedPerRun, null);
});

test("weekly time uses the manager's frequency and skips tasks without both modes", () => {
  const runs = [run("invoice", "manual", 600), run("invoice", "steerdesk", 120), run("release", "manual", 300)];
  const week = weeklySummary(runs, { invoice: 3 });
  assert.equal(week.measuredTasks, 1);
  assert.equal(week.savedWeek, 1440);
  assert.equal(formatDuration(week.savedWeek), "24 min");
});

test("the report section appears only after a full comparison and states its limits", () => {
  assert.deepEqual(timeCheckReport([run("invoice", "manual", 600)], {}), []);
  const lines = timeCheckReport([run("invoice", "manual", 600), run("invoice", "steerdesk", 150)], {}).join("\n");
  assert.match(lines, /## Measured time check/);
  assert.match(lines, /10 min by hand .* 2 min 30 s with Steerdesk/);
  assert.match(lines, /not a forecast/);
});
