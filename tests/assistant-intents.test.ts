import assert from "node:assert/strict";
import test from "node:test";
import { classifyIntent } from "../lib/assistant-intents";
import { portfolioAnswer, portfolioPromptsFor, portfolioSignals } from "../lib/portfolio-logic";
import { jiraIssues } from "../lib/jira-snapshot";
import { includeManagerDecisions } from "../lib/manager-signals";
import { portfolioReport } from "../lib/portfolio-logic";

const same = (scope: string, phrasings: string[]) => {
  const answers = phrasings.map(question => portfolioAnswer(scope, question));
  for (const [index, answer] of answers.entries()) {
    assert.equal(answer.text, answers[0].text, phrasings[index]);
    assert.deepEqual(answer.ids, answers[0].ids, phrasings[index]);
  }
  return answers[0];
};

test("release phrasings reach the same Northwind answer", () => {
  const answer = same("NA", ["Is the project ready to launch?", "What else is needed for the release?", "When will production go live?",
    "is it ready for release", "Has the launch been approved?", "Can we ship this?", "Is Northwind ready?"]);
  assert.equal(answer.insufficient, true);
  assert.ok(answer.ids.includes("NA-6"));
  assert.match(answer.text, /does not establish an approved launch date/);
  assert.deepEqual(portfolioAnswer("all", "Is Northwind ready to launch?").ids, answer.ids);
});

test("invoice phrasings show the discrepancies and the Finance question", () => {
  const answer = same("NA", ["What is wrong with the invoice?", "Why does the Northwind invoice need review?", "What's wrong with the bill?",
    "Why is INV-2 flagged?", "Is the invoice ready to approve?"]);
  assert.equal(answer.insufficient, true);
  assert.ok(answer.ids.includes("INV-2"));
  assert.match(answer.text, /Needs Review|Ready for Approval/);
  assert.match(answer.followUp ?? "", /Finance/);
});

test("ERP and portal phrasings separate a shared invoice from a blocking link", () => {
  const answer = same("AMC", ["Is the portal waiting for ERP cleanup?", "Does ERP cleanup block the supplier portal?",
    "What links ERP cleanup and the supplier portal?", "Does AMC-2 block AMC-3?"]);
  assert.equal(answer.insufficient, true);
  assert.match(answer.text, /no recorded Jira blocking link/);
  assert.match(answer.text, /does not establish a delivery dependency/);
});

test("'what to check first' uses the same signals as Overview", () => {
  for (const scope of ["NA", "AMC", "BL", "HES"]) {
    const signals = portfolioSignals(scope);
    const answer = same(scope, ["What should I check first?", "Where should I start?", "What needs attention?"]);
    if (signals.length) {
      assert.equal(answer.ids[0], signals[0].id, scope);
      assert.ok(answer.text.includes(signals[0].message), scope);
      assert.ok(answer.followUp, scope);
    }
  }
  const portfolioWide = portfolioAnswer("all", "What should I check first?");
  assert.ok(portfolioSignals("all").some(signal => signal.id === portfolioWide.ids[0]));
});

test("no signals is reported without claiming the project is healthy", () => {
  const summit = portfolioAnswer("SFG", "What should I check first?");
  assert.match(summit.text, /demo scenario/i);
  const real = { at: "2026-12-01T13:39:53Z", tickets: jiraIssues, invoices: [], evidence: {} };
  const answer = portfolioAnswer("SFG", "What should I check first?", real);
  assert.doesNotMatch(answer.text, /on track\.$/);
});

test("questions the snapshot cannot answer name the missing source", () => {
  for (const [scope, question, pattern] of [
    ["NA", "What is the budget for this project?", /Budgets and cost records are not imported/],
    ["BL", "Who owns the delivery?", /Assignees and owners are not imported/],
    ["NA", "Has the client approved the dashboard?", /No client approval/],
    ["BL", "What is the deadline?", /due date/],
    ["NA", "Tell me a joke", /does not establish/],
  ] as const) {
    const answer = portfolioAnswer(scope, question);
    assert.equal(answer.insufficient, true, question);
    assert.match(answer.text, pattern, question);
    assert.ok(answer.followUp, question);
  }
});

test("scope mismatches are explained instead of answered with another project's data", () => {
  assert.match(portfolioAnswer("BL", "Is the project ready to launch?").text, /Northwind Analytics only/);
  assert.match(portfolioAnswer("NA", "Is the portal waiting for ERP cleanup?").text, /Atlas Manufacturing Co only/);
  assert.match(portfolioAnswer("BL", "Is Northwind ready to launch?").text, /Select Northwind Analytics/);
  assert.match(portfolioAnswer("NA", "Why is NA-99 slow?").text, /NA-99 is not in the selected scope/);
  assert.match(portfolioAnswer("NA", "What should I check first?").text, /^Review first: Draft invoice INV-2 · /);
});

test("invoice questions for other clients use the register only", () => {
  const answer = portfolioAnswer("BL", "Which draft invoices need review?");
  assert.ok(answer.ids.includes("INV-3"));
  assert.match(answer.text, /register/);
  assert.doesNotMatch(answer.text, /54 hours/);
  const all = portfolioAnswer("all", "Which draft invoices need review?");
  assert.match(all.text, /3 of 8/);
  assert.ok(all.ids.includes("INV-2") && all.ids.includes("INV-3") && all.ids.includes("INV-5"));
});

test("status lists and issue lookups keep working", () => {
  assert.match(portfolioAnswer("NA", "Which issues are in progress?").text, /in In progress|issues/);
  assert.match(portfolioAnswer("NA", "What is NA-6?").text, /Deployment|NA-6/i);
  assert.equal(portfolioAnswer("NA", "NA-6").insufficient, false);
  assert.equal(portfolioAnswer("all", "Where does work spend the most time?").insufficient, true);
  assert.equal(classifyIntent("", "all"), "unknown");
});

test("suggested prompts fit the project and each one is answerable", () => {
  for (const scope of ["all", "NA", "AMC", "BL", "CPRG", "HES", "SFG"]) {
    const prompts = portfolioPromptsFor(scope);
    assert.ok(prompts.length >= 3, scope);
    for (const prompt of prompts) {
      const answer = portfolioAnswer(scope, prompt);
      assert.ok(answer.text.length > 20, scope + ": " + prompt);
      assert.doesNotMatch(answer.text, /is available for .* only/, scope + ": " + prompt);
      assert.doesNotMatch(answer.text, /does not establish the requested detail/, scope + ": " + prompt);
    }
  }
  assert.ok(portfolioPromptsFor("NA").some(prompt => /launch/.test(prompt)));
  assert.ok(!portfolioPromptsFor("BL").some(prompt => /launch|ERP/.test(prompt)));
});

test("an assistant follow-up lands in the report with its source link", () => {
  const answer = portfolioAnswer("NA", "What should I check first?");
  const signal = portfolioSignals("NA").find(item => item.id === answer.ids[0])!;
  const report = includeManagerDecisions(portfolioReport("NA"), [{ signal, text: answer.followUp! }]);
  assert.match(report, new RegExp("Manager review notes[\\s\\S]*browse/" + signal.id));
});

test("risk, attention and summary phrasings use the Overview signals", () => {
  for (const [scope, question] of [["NA", "Where are the risks?"], ["NA", "How is the project going?"], ["BL", "Why is Bluebird flagged?"], ["HES", "Give me a status summary"]] as const) {
    const answer = portfolioAnswer(scope, question);
    assert.equal(answer.ids[0], portfolioSignals(scope)[0].id, question);
    assert.deepEqual(answer.signal, portfolioSignals(scope)[0], question);
  }
  const all = portfolioAnswer("all", "Which client is most at risk?");
  assert.match(all.text, /^Start with Northwind Analytics/);
  assert.match(portfolioAnswer("all", "What's the risk for Bluebird?").text, /BL-5/);
});

test("overdue questions list only Overdue signals with their recorded dates", () => {
  const answer = portfolioAnswer("BL", "Which tasks are late?");
  assert.deepEqual(answer.ids, portfolioSignals("BL").filter(signal => signal.category === "Overdue").map(signal => signal.id));
  assert.match(answer.text, /2026-10-07/);
  assert.match(answer.text, /not an agreed plan/);
  const none = portfolioAnswer("SFG", "What is overdue?");
  assert.equal(none.insufficient, true);
  assert.match(none.text, /does not confirm/);
});

test("issue questions show status, recorded due date and the matching signal", () => {
  const na6 = portfolioAnswer("NA", "Is NA-6 overdue?");
  assert.match(na6.text, /To Do.*2026-10-09.*Overdue/);
  assert.equal(na6.signal?.category, "Overdue");
  assert.deepEqual(portfolioAnswer("NA", "What is the due date of NA-6?").ids, ["NA-6"]);
  assert.match(portfolioAnswer("NA", "Why is NA-6 flagged?").text, /2026-10-09/);
  assert.match(portfolioAnswer("NA", "Is NA-7 overdue?").text, /2026-12-11.*No attention signal/);
  assert.equal(portfolioAnswer("NA", "When will NA-6 go live?").signal?.category, "Release review");
  assert.match(portfolioAnswer("AMC", "Is AMC-3 overdue?").text, /No due date is recorded/);
  assert.match(portfolioAnswer("AMC", "How are AMC-2 and AMC-3 related?").text, /no recorded Jira blocking link/);
});

test("billing wording reaches the invoice scenario", () => {
  for (const question of ["Why is the amount 3970?", "Are the hours right?", "How many hours were logged?"]) {
    const answer = portfolioAnswer("NA", question);
    assert.ok(answer.ids.includes("INV-2"), question);
    assert.equal(answer.signal?.id, "INV-2", question);
  }
});

test("more unsupported topics name the missing source", () => {
  for (const [question, pattern] of [["Is the client happy?", /No client approval or feedback/], ["Are the tests passing?", /Test results and QA reports are not imported/],
    ["What changed since last week?", /workspace setup activity/]] as const) {
    const answer = portfolioAnswer("NA", question);
    assert.equal(answer.insufficient, true, question);
    assert.match(answer.text, pattern, question);
    assert.ok(answer.followUp, question);
  }
});

test("assistant follow-ups keep the same note category as the Overview panels", () => {
  assert.equal(portfolioAnswer("NA", "Is the project ready to launch?").signal?.category, "Release review");
  assert.equal(portfolioAnswer("AMC", "Is the portal waiting for ERP cleanup?").signal?.category, "Dependency review");
  assert.equal(portfolioAnswer("AMC", "Is the portal waiting for ERP cleanup?").signal?.id, "AMC-3");
  assert.equal(portfolioAnswer("NA", "What is wrong with the invoice?").signal?.category, "Billing data gap");
});

test("portfolio signals follow the project card order", () => {
  const order = [...new Set(portfolioSignals("all").map(signal => signal.project))];
  assert.deepEqual(order, ["NA", "BL", "HES", "AMC"]);
});

test("the report lists the same signals and next steps as Overview", () => {
  const report = portfolioReport("NA");
  assert.match(report, /## Needs attention/);
  for (const signal of portfolioSignals("NA")) assert.ok(report.includes("browse/" + signal.id + ") · " + signal.category), signal.id);
  assert.match(report, /Next step: Ask Finance/);
  assert.equal(report.match(/the Jira approval field says Ready for Approval/g)?.length, 1);
  assert.doesNotMatch(portfolioReport("SFG"), /## Needs attention/);
});

test("refreshed data with missing records is explained instead of guessed", () => {
  const partial = { at: "2026-12-01T13:39:53Z", tickets: jiraIssues.filter(ticket => ticket.id !== "NA-6"), invoices: [], evidence: {} };
  const release = portfolioAnswer("NA", "Is the project ready to launch?", partial);
  assert.match(release.text, /no NA-6 deployment record/);
  assert.equal(release.signal, undefined);
  assert.match(portfolioAnswer("NA", "What is wrong with the invoice?", partial).text, /does not contain INV-2/);
  assert.match(portfolioAnswer("NA", "What is overdue?", partial).text, /No open issue/);
});
