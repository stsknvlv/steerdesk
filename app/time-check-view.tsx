"use client";

// Time check: the estimated time a manager saves with Steerdesk on five routine tasks.
// The figures come from lib/time-check.ts (timeEstimates) and are labelled as an estimate on screen.
import { Timer } from "lucide-react";
import { estimateTotals, formatDuration, timeEstimates } from "../lib/time-check";

const hours = (seconds: number) => seconds >= 3000 ? (Math.round(seconds / 360) / 10) + " h" : Math.round(seconds / 60) + " min";

// By hand against Steerdesk for each task. Each row has its own scale, so the gap reads at a glance.
export default function TimeCheckView() {
  const totals = estimateTotals();
  return <section className="card panel timeCheck">
    <h2 className="iconHeading"><span><Timer size={17} aria-hidden="true"/></span>Estimated time saved</h2>
    <p>An estimate, not a measurement. It counts what a manager has to open and read in Jira and Confluence for each task, at normal reading speed, against opening the Steerdesk screen and reading the answer. Writing the final message is left out: it takes the same time either way.</p>
    <div className="timeTotals">
      <div><small>By hand, per week</small><strong>{hours(totals.manual)}</strong></div>
      <div><small>With Steerdesk, per week</small><strong>{hours(totals.steerdesk)}</strong></div>
      <div className="saved"><small>Saved per week, per manager</small><strong>≈ {hours(totals.saved)}</strong></div>
    </div>
    <div className="estimateList">{timeEstimates.map(task => <article key={task.id} className="estimateRow">
      <div className="estimateHead"><strong>{task.title}</strong><small>{task.perWeek}× a week · saves ≈ {formatDuration((task.manual - task.steerdesk) * task.perWeek)} a week</small></div>
      <div className="estimateBar"><span className="estimateLabel">By hand</span><span className="estimateTrack"><span className="manual" style={{ width: "100%" }}/></span><span className="estimateValue">≈ {formatDuration(task.manual)} <small>({formatDuration(task.low)}–{formatDuration(task.high)})</small></span></div>
      <div className="estimateBar"><span className="estimateLabel">Steerdesk</span><span className="estimateTrack"><span className="steerdesk" style={{ width: Math.max(2, 100 * task.steerdesk / task.manual) + "%" }}/></span><span className="estimateValue">≈ {formatDuration(task.steerdesk)}</span></div>
      <p className="estimateHow">By hand: {task.byHand}</p>
    </article>)}</div>
    <p className="timeNote">Likely on the low side: slow page loads, switching between tabs and missed discrepancies are not counted. Fictional demo data.</p>
  </section>;
}
