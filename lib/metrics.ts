import { snapshot, stages, status, type Ticket } from "./project";

const hour = 3600000;
export const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (!sorted.length) return null;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

export function analyze(tickets: Ticket[], asOf = snapshot) {
  const cutoff = Date.parse(asOf);
  const visible = tickets.flatMap(ticket => {
    const history = ticket.history.filter(event => Date.parse(event.at) <= cutoff)
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
      .filter((event, i, all) => i === 0 || event.status !== all[i - 1].status);
    return history.length ? [{ ...ticket, history }] : [];
  });
  const completed = visible.filter(ticket => status(ticket) === "Done");
  const cycle = completed.flatMap(ticket => {
    const active = ticket.history.find(event => event.status === "In Progress");
    return active ? [(Date.parse(ticket.history.at(-1)!.at) - Date.parse(active.at)) / hour] : [];
  });
  const flow = stages.filter(stage => stage !== "Done").map(stage => {
    const durations = visible.flatMap(ticket => ticket.history.flatMap((event, i) => {
      const next = ticket.history[i + 1];
      return event.status === stage && next ? [(Date.parse(next.at) - Date.parse(event.at)) / hour] : [];
    }));
    const current = visible.filter(ticket => status(ticket) === stage).map(ticket => ({
      id: ticket.id, hours: (cutoff - Date.parse(ticket.history.at(-1)!.at)) / hour,
    }));
    return { stage, medianHours: median(durations), visits: durations.length, current };
  });
  const bottleneck = flow.filter(row => row.stage !== "To Do" && row.visits >= 3)
    .sort((a,b) => (b.medianHours ?? 0) - (a.medianHours ?? 0))[0];
  return { total: visible.length, done: completed.length, cycle: median(cycle), cycleCount: cycle.length, flow, bottleneck,
    blocked: visible.filter(ticket => status(ticket) === "Blocked") };
}
