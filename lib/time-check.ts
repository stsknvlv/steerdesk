// Time check: the manager times the same task done by hand (Jira and Confluence in the browser)
// and with Steerdesk, then compares the averages. Nothing is estimated: the figures are the runs.

export type Mode = "manual" | "steerdesk";
export type Run = { task: string; mode: Mode; seconds: number; missed: boolean; at: string };

export const timeTasks = [
  { id: "triage", title: "Find the project that needs attention first", done: "You can name the project, the reason and the source issue.", perWeek: 5 },
  { id: "invoice", title: "Check whether INV-2 can be sent", done: "You found all three field conflicts and know who has to confirm them.", perWeek: 2 },
  { id: "release", title: "Check whether the Northwind launch is approved", done: "You know the approval state, the gates and the record that says so.", perWeek: 1 },
  { id: "dependency", title: "Check whether the Atlas portal waits for ERP cleanup", done: "You can tell a blocking link from a shared invoice link and name the open question.", perWeek: 1 },
  { id: "status", title: "Prepare a short status update for one project", done: "Open work, risks and next steps with links, ready to send.", perWeek: 3 },
  { id: "weekly", title: "Prepare the weekly status for all six clients", done: "A red, amber or green rating with reasons, late work, decisions and risks for each client, with sources.", perWeek: 1 },
  { id: "call", title: "Prepare for a client call with Bluebird", done: "Agenda, questions to ask and open actions, ready before the call.", perWeek: 3 },
  { id: "money", title: "Find money at risk across all clients", done: "You can name the drafts that are blocked and why, accepted work not invoiced, and limits close to being used up.", perWeek: 1 },
  { id: "followups", title: "Write follow-ups for late work and pending decisions", done: "One message per owner with the item, the date and the ask.", perWeek: 2 },
  { id: "datacheck", title: "Check Jira and the RAID logs for gaps", done: "Open issues without dates or owners, and problems missing from the RAID log.", perWeek: 1 },
] as const;
export type TaskId = typeof timeTasks[number]["id"];

export const runsLabel = (count: number) => count + (count === 1 ? " run" : " runs");
const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

export function taskSummary(runs: Run[], task: string) {
  const own = runs.filter(run => run.task === task);
  const manual = own.filter(run => run.mode === "manual");
  const steerdesk = own.filter(run => run.mode === "steerdesk");
  const manualAvg = average(manual.map(run => run.seconds));
  const steerdeskAvg = average(steerdesk.map(run => run.seconds));
  return {
    manualRuns: manual.length, steerdeskRuns: steerdesk.length,
    manualAvg, steerdeskAvg,
    savedPerRun: manualAvg !== null && steerdeskAvg !== null ? manualAvg - steerdeskAvg : null,
    missedManual: manual.filter(run => run.missed).length,
    missedSteerdesk: steerdesk.filter(run => run.missed).length,
  };
}

// Weekly time saved for the tasks that have runs in both modes, using the manager's own weekly frequency.
export function weeklySummary(runs: Run[], perWeek: Record<string, number>) {
  const rows = timeTasks.map(task => ({ ...task, ...taskSummary(runs, task.id), times: perWeek[task.id] ?? task.perWeek }));
  const measured = rows.filter(row => row.savedPerRun !== null);
  const manualWeek = measured.reduce((sum, row) => sum + (row.manualAvg ?? 0) * row.times, 0);
  const steerdeskWeek = measured.reduce((sum, row) => sum + (row.steerdeskAvg ?? 0) * row.times, 0);
  return { rows, measuredTasks: measured.length, manualWeek, steerdeskWeek, savedWeek: manualWeek - steerdeskWeek };
}

export function formatDuration(seconds: number | null) {
  if (seconds === null) return "—";
  const total = Math.round(Math.abs(seconds));
  const minutes = Math.floor(total / 60), rest = total % 60;
  return (seconds < 0 ? "−" : "") + (minutes ? minutes + " min" + (rest ? " " + rest + " s" : "") : rest + " s");
}

export function timeCheckReport(runs: Run[], perWeek: Record<string, number>): string[] {
  const week = weeklySummary(runs, perWeek);
  if (!week.measuredTasks) return [];
  return ["## Measured time check",
    "Measured by the manager on the fictional test portfolio: each task was done by hand in Jira and Confluence and with Steerdesk. Averages of the recorded runs; weekly figures use the manager's own frequency. A small trial, not a forecast for real projects.",
    week.rows.filter(row => row.savedPerRun !== null).map(row => "- " + row.title + ": " + formatDuration(row.manualAvg) + " by hand (" + runsLabel(row.manualRuns) + ") vs " +
      formatDuration(row.steerdeskAvg) + " with Steerdesk (" + runsLabel(row.steerdeskRuns) + "), " + row.times + " times a week" +
      (row.missedManual || row.missedSteerdesk ? "; missed items: " + row.missedManual + " by hand, " + row.missedSteerdesk + " with Steerdesk" : "")).join("\n"),
    "Per week: " + formatDuration(week.manualWeek) + " by hand vs " + formatDuration(week.steerdeskWeek) + " with Steerdesk, saving " + formatDuration(week.savedWeek) + "."];
}

// Estimated times, not measurements. Worked out on 2026-12-10 from how much a manager reads by hand
// in this demo: about 10-15 s to find and open an issue or page, careful reading at about 150 words
// a minute, skimming at about 250. Writing the final answer is left out because it is the same either
// way, except for the weekly status, whose draft Steerdesk writes. "With Steerdesk" is opening the screen and
// reading the result. The figures are cautious on purpose. See DEMO.md, "Estimated time saved".
export const timeEstimates = [
  { id: "invoice", title: "Check whether INV-2 can be sent", manual: 240, low: 180, high: 360, steerdesk: 30, perWeek: 2,
    byHand: "Open INV-2 in Jira, compare its description with six fields, then find the invoice review procedure in Confluence." },
  { id: "release", title: "Check whether the Northwind launch is approved", manual: 330, low: 240, high: 420, steerdesk: 40, perWeek: 1,
    byHand: "Read NA-4 to NA-7 in Jira, then the go/no-go notes and the Northwind client page in Confluence." },
  { id: "money", title: "Find money at risk across all clients", manual: 900, low: 720, high: 1200, steerdesk: 90, perWeek: 1,
    byHand: "Open eight invoice drafts in Jira, then the billing and milestone sections of six client pages." },
  { id: "call", title: "Prepare for a client call with Bluebird", manual: 390, low: 300, high: 600, steerdesk: 60, perWeek: 3,
    byHand: "Read the Bluebird issues and INV-3, the client page and the M2 acceptance record, then draft an agenda." },
  { id: "weekly", title: "Prepare the weekly status for all six clients", manual: 1380, low: 1200, high: 1500, steerdesk: 300, perWeek: 1,
    byHand: "Skim six client pages and 35 issues for what changed, then write a short status for each client. A manager who knows the projects reads less." },
] as const;

export function estimateTotals() {
  const manual = timeEstimates.reduce((sum, task) => sum + task.manual * task.perWeek, 0);
  const steerdesk = timeEstimates.reduce((sum, task) => sum + task.steerdesk * task.perWeek, 0);
  return { manual, steerdesk, saved: manual - steerdesk };
}
