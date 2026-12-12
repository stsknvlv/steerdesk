import assert from "node:assert/strict";
import test from "node:test";
import { callDraft, googleCalendarUrl, nextSlot, outlookCalendarUrl } from "../lib/calendar-links";
import { portfolioSignals, nextStep } from "../lib/portfolio-logic";

test("the default slot is the next working day at 10:00 for 30 minutes", () => {
  const friday = new Date(2026, 11, 4, 15, 0);
  const { start, end } = nextSlot(friday);
  assert.equal(start.getDay(), 1);
  assert.equal(start.getHours(), 10);
  assert.equal(end.getTime() - start.getTime(), 30 * 60 * 1000);
});

test("a follow-up call carries the signal, the next step and its sources", () => {
  const signal = portfolioSignals("NA")[0];
  const draft = callDraft(signal, "Northwind Analytics", nextStep[signal.category], ["INV-2: https://stsknvlv.atlassian.net/browse/INV-2"], new Date(2026, 11, 2, 9));
  assert.equal(draft.title, "Northwind Analytics · INV-2: Billing data gap");
  assert.match(draft.details, /Ask Finance/);
  assert.match(draft.details, /browse\/INV-2/);
  const google = new URL(googleCalendarUrl(draft));
  assert.equal(google.hostname, "calendar.google.com");
  assert.equal(google.searchParams.get("dates"), "20261203T100000/20261203T103000");
  const outlook = new URL(outlookCalendarUrl(draft));
  assert.equal(outlook.searchParams.get("startdt"), "2026-12-03T10:00:00");
  assert.equal(outlook.searchParams.get("subject"), draft.title);
});
