import { jiraIssues } from "./jira-snapshot";
import type { LiveSnapshot } from "./live-snapshot";
import { status } from "./project";

export type JiraLink = { type: string; relation: string; issue: string };
type DependencyState = "Blocking link recorded" | "No blocking link recorded" | "Link data unavailable";
const relatedWork = [["AMC-2","ERP master-data cleanup"],["AMC-3","Supplier portal"],["AMC-4","Upload validation"],["AMC-5","ERP handover"]] as const;
const offlineLinks: Record<string,JiraLink[]> = {
  "AMC-2": [{ type: "Relates", relation: "relates to", issue: "INV-9" }],
  "AMC-3": [{ type: "Relates", relation: "relates to", issue: "INV-9" }],
  "AMC-4": [], "AMC-5": [],
};

export function atlasDependencies(live?: LiveSnapshot) {
  const issues = live?.tickets ?? jiraIssues;
  const rows = relatedWork.map(([key,title]) => {
    const issue = issues.find(item => item.id === key);
    const links = issue ? (live ? live.evidence[key]?.links : offlineLinks[key]) : undefined;
    return { key, title, status: issue ? status(issue) : null, links };
  });
  const portal = rows.find(row => row.key === "AMC-3");
  const blockers = (portal?.links ?? []).filter(link => link.type.toLowerCase() === "blocks" &&
    /^(is )?blocked by$/i.test(link.relation.trim()));
  const state: DependencyState = blockers.length ? "Blocking link recorded"
    : portal?.links ? "No blocking link recorded" : "Link data unavailable";
  let text = "Portal link data is unavailable in this snapshot.";
  if (state === "Blocking link recorded") text = "Jira records this work as blocking the portal: " + blockers.map(link => link.issue).join(", ") + ". Confirm whether the dependency is still active.";
  if (state === "No blocking link recorded") {
    const sharedInvoice = rows.find(row => row.key === "AMC-2")?.links?.some(link => link.type === "Relates" && link.issue === "INV-9")
      && portal?.links?.some(link => link.type === "Relates" && link.issue === "INV-9");
    text = "The portal has no recorded Jira blocking link." +
      (sharedInvoice ? " ERP cleanup and the portal both relate to invoice INV-9. The shared invoice does not establish a delivery dependency." : "");
  }
  return { rows, state, text, blockers,
    followUp: "Can the Product Owner confirm whether accepted ERP cleanup or file validation is required before portal acceptance?",
  };
}
