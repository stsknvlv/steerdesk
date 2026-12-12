import type { Signal } from "./manager-signals";

export type ProjectSort = "attention" | "open" | "completed" | "completion";
export type ProjectStats = { key: string; name: string; done: number; total: number };

export function projectPriority(projects: ProjectStats[], signals: Signal[], order: ProjectSort) {
  return projects.map(project => {
    const attention = signals.filter(signal => signal.project === project.key);
    const urgent = attention.filter(signal => signal.category === "Blocked" || signal.category === "Billing data gap").length;
    return { ...project, attention: attention.length, urgent, open: project.total - project.done,
      completion: project.total ? project.done / project.total : null };
  }).sort((a, b) => {
    const primary = order === "open" ? b.open - a.open
      : order === "completed" ? b.done - a.done
      : order === "completion" ? (a.completion ?? 2) - (b.completion ?? 2)
      : 0;
    return primary || b.urgent - a.urgent || b.attention - a.attention || b.open - a.open || a.name.localeCompare(b.name);
  });
}
