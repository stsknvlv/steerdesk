import assert from "node:assert/strict";
import test from "node:test";
import { projectPriority } from "../lib/portfolio-priority";
import type { Signal } from "../lib/manager-signals";

const projects = [{key:"A",name:"A",done:2,total:6},{key:"B",name:"B",done:3,total:5},{key:"C",name:"C",done:0,total:0}];
const signals: Signal[] = [
  {id:"A-1",project:"A",category:"Overdue",title:"Issue",message:"Past date"},
  {id:"B-1",project:"B",category:"Billing data gap",title:"Invoice",message:"Conflict"},
];
test("sort modes distinguish urgency, open totals and completion", () => {
  assert.deepEqual(projectPriority(projects,signals,"attention").map(entry=>entry.key), ["B","A","C"]);
  assert.deepEqual(projectPriority(projects,signals,"open").map(entry=>entry.key), ["A","B","C"]);
  assert.deepEqual(projectPriority(projects,signals,"completed").map(entry=>entry.key), ["B","A","C"]);
  assert.deepEqual(projectPriority(projects,signals,"completion").map(entry=>entry.key), ["A","B","C"]);
});
