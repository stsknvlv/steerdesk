import assert from "node:assert/strict";
import test from "node:test";
import { reviewedEvidence } from "../lib/reviewed-evidence";
import { clientFacts, ownerOf } from "../lib/client-facts";
import { contracts, portfolioBudget } from "../lib/budget";
import { portfolioWeekly, weeklyMarkdown, weeklyStatus, weekOf } from "../lib/weekly-status";
import { diffBaseline, makeBaseline } from "../lib/changes";
import { callBrief } from "../lib/call-brief";
import { followUps, mailtoUrl } from "../lib/follow-ups";
import { dataCheck, raidMarkdown, raidProposal } from "../lib/data-check";
import { timeTasks } from "../lib/time-check";

test("client facts come from the Confluence client page and the Jira descriptions", () => {
  const na = clientFacts("NA");
  assert.equal(na.engagement["delivery manager"], "Hannah Brooks");
  assert.equal(na.raid.length, 5);
  assert.ok(na.decisions.some(row => row.state === "Not decided" && /go-live date/.test(row.decision)));
  assert.deepEqual(ownerOf("NA-6"), { name: "Priya Nair", role: "Developer" });
  assert.equal(clientFacts("BL").milestones.find(row => row.issue === "BL-3")?.value, "$18,000");
});

test("contract terms in the budget match the billing rules issues", () => {
  const rules = (key: string) => reviewedEvidence[key + "-1"].description;
  assert.match(rules("NA"), new RegExp(contracts.NA.cap + " hours per billing period"));
  assert.match(rules("CPRG"), new RegExp("includes " + contracts.CPRG.included + " hours"));
  assert.match(rules("CPRG"), new RegExp("\\$" + contracts.CPRG.overageRate + " per hour"));
  assert.match(rules("HES"), /\$9,800/);
  assert.match(rules("AMC"), new RegExp("\\$" + contracts.AMC.rate + " per hour"));
  assert.match(rules("SFG"), /PO-SF-4471/);
  assert.match(rules("BL"), /not received yet/);
});

test("budget separates blocked drafts, drafts waiting for approval and accepted work not invoiced", () => {
  const budget = portfolioBudget("all");
  assert.equal(budget.drafted, 47170);
  assert.deepEqual(budget.blocked.ids, ["INV-2", "INV-3", "INV-5"]);
  assert.equal(budget.blocked.total, 27015);
  assert.equal(budget.waiting.total, 20155);
  assert.equal(budget.acceptedNotInvoiced, 18000);
  const na = budget.clients.find(client => client.key === "NA")!;
  assert.deepEqual([na.usage?.used, na.usage?.limit], [46, 50]);
  const hes = budget.clients.find(client => client.key === "HES")!;
  assert.ok(hes.flags.some(flag => flag.tone === "warning" && /49% lower/.test(flag.text)));
  assert.ok(hes.flags.some(flag => /without a recorded client approval/.test(flag.text)));
  assert.match(budget.clients.find(client => client.key === "CPRG")!.projection, /\$850 a month/);
});

test("weekly status rates each client with its reasons and cites owners", () => {
  const rating = Object.fromEntries(portfolioWeekly().map(item => [item.key, item.rag]));
  assert.deepEqual(rating, { BL: "Red", NA: "Red", AMC: "Amber", CPRG: "Amber", HES: "Amber", SFG: "Green" });
  const na = weeklyStatus("NA");
  assert.match(na.headline, /INV-2/);
  assert.ok(na.overdue[0].text.includes("Priya Nair"));
  assert.equal(na.week, "2026-11-30");
  assert.match(weeklyMarkdown(na), /Review before sending/);
  assert.equal(weekOf("2026-12-06"), "2026-11-30");
});

test("changes since the last review list status and due date moves", () => {
  const baseline = makeBaseline(undefined, "2026-12-01T09:00:00Z");
  assert.deepEqual(diffBaseline(baseline, undefined), []);
  const older = { ...baseline, issues: { ...baseline.issues, "NA-6": { status: "Done", due: "2026-10-01" } }, signals: baseline.signals.filter(key => !key.startsWith("BL-5")) };
  const changes = diffBaseline(older, undefined);
  assert.ok(changes.some(change => change.id === "NA-6" && change.kind === "status"));
  assert.ok(changes.some(change => change.id === "NA-6" && change.kind === "due"));
  assert.ok(changes.some(change => change.id === "BL-5" && change.kind === "signal-new"));
  assert.ok(diffBaseline(older, undefined, "AMC").every(change => change.project === "AMC"));
});

test("call brief fits 30 minutes and asks the questions the sources leave open", () => {
  const bl = callBrief("BL");
  assert.ok(bl.agenda.reduce((sum, item) => sum + item.minutes, 0) <= 30);
  assert.ok(bl.questions.some(item => /PO number/.test(item.text)));
  const na = callBrief("NA");
  assert.ok(na.openActions.some(item => /NA-5 regression/.test(item.text)));
  assert.ok(na.questions.some(item => /go-live date/.test(item.text)));
});

test("follow-ups address the recorded owner and never send anything", () => {
  const drafts = followUps("all");
  const na6 = drafts.find(draft => draft.key === "NA-6-overdue")!;
  assert.match(na6.to, /Priya Nair/);
  assert.match(na6.body, /2026-10-09/);
  assert.match(na6.body, /Hannah Brooks$/);
  const po = drafts.find(draft => draft.key === "BL-po")!;
  assert.equal(po.email, "finance@bluebird-logistics.example.com");
  assert.match(mailtoUrl(po), /^mailto:finance@bluebird-logistics\.example\.com\?subject=Bluebird%20Logistics/);
  assert.ok(followUps("NA").every(draft => draft.project === "NA"));
});

test("data check finds gaps and proposes RAID rows only for problems the RAID table misses", () => {
  const findings = dataCheck("all");
  assert.ok(findings.some(item => item.project === "NA" && /Release manager: Not assigned/.test(item.text)));
  assert.ok(findings.some(item => item.id === "INV-3" && item.severity === "Fix"));
  assert.ok(findings.some(item => item.id === "NA-5" && /without a due date/.test(item.text)));
  assert.deepEqual(raidProposal("AMC").map(row => row.ids[0]), ["AMC-4"]);
  assert.deepEqual(raidProposal("NA"), []);
  assert.match(raidMarkdown("HES"), /\| Add \| Issue \| HES-4/);
});

test("time check covers the new manager tasks", () => {
  for (const id of ["weekly", "call", "money", "followups", "datacheck"]) assert.ok(timeTasks.some(task => task.id === id));
});
