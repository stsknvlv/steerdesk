import assert from "node:assert/strict";
import test from "node:test";
import { assistantAnswer, assistantPromptsFor } from "../lib/assistant";
import { morningBriefing } from "../lib/briefing";
import { makeBaseline } from "../lib/changes";

test("money questions use the budget figures", () => {
  for (const question of ["How much money is blocked?", "Сколько денег зависло?", "What is not invoiced yet?"]) {
    const answer = assistantAnswer("all", question);
    assert.equal(answer.insufficient, false, question);
    assert.match(answer.text, /\$27,015/, question);
    assert.match(answer.text, /\$18,000/, question);
    assert.equal(answer.open?.view, "Billing");
  }
});

test("ownership and workload come from the owners recorded in Jira", () => {
  const load = assistantAnswer("all", "Who is overloaded?");
  assert.equal(load.insufficient, false);
  assert.ok(load.lines!.length > 1);
  assert.match(load.text, /not hours or capacity/);
  const one = assistantAnswer("all", "Кто отвечает за NA-6?");
  assert.deepEqual(one.ids, ["NA-6"]);
  assert.match(one.text, /NA-6/);
});

test("call preparation returns the agenda for the named client", () => {
  for (const question of ["Prepare me for the Bluebird call", "Подготовь меня к звонку с Bluebird"]) {
    const answer = assistantAnswer("all", question);
    assert.equal(answer.open?.project, "BL", question);
    assert.ok(answer.lines!.some(line => /min/.test(line)), question);
  }
  assert.match(assistantAnswer("all", "Prepare me for a client call").text, /Name the client/);
});

test("changes are listed only against a saved review", () => {
  assert.equal(assistantAnswer("all", "What changed since last week?").insufficient, true);
  const baseline = makeBaseline(undefined, "2026-12-01T10:00:00Z");
  assert.match(assistantAnswer("all", "What changed since last week?", undefined, baseline).text, /No changes/);
});

test("Russian questions reach the existing answers", () => {
  assert.deepEqual(assistantAnswer("all", "Что просрочено?").ids, assistantAnswer("all", "What is overdue?").ids);
  assert.deepEqual(assistantAnswer("all", "С чего начать?").ids, assistantAnswer("all", "What should I check first?").ids);
  assert.ok(assistantAnswer("all", "Нортвинд готов к запуску?").ids.includes("NA-6"));
});

test("margin stays unanswered and every suggested prompt is understood", () => {
  assert.equal(assistantAnswer("NA", "What is our profit margin?").insufficient, true);
  for (const scope of ["all", "BL"]) for (const prompt of assistantPromptsFor(scope)) assert.doesNotMatch(assistantAnswer(scope, prompt).text, /does not establish the requested detail/, prompt);
});

test("the morning briefing lists every problem once, grouped by client", () => {
  const briefing = morningBriefing();
  assert.equal(briefing.blocked, 27015);
  assert.equal(briefing.notInvoiced, 18000);
  assert.deepEqual(briefing.clients.map(client => client.project), ["BL", "NA", "HES", "AMC"]);
  assert.deepEqual(briefing.clients.map(client => client.urgent), [true, true, false, false]);
  assert.deepEqual(briefing.actions.map(action => action.source), ["BL-1", "BL-5", "INV-2", "NA-6", "INV-5", "HES-4", "AMC-4"]);
  assert.equal(new Set(briefing.actions.map(action => action.draft.key)).size, briefing.actions.length);
});
