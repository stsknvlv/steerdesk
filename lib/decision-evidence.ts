import type { LiveSnapshot } from "./live-snapshot";
import { jiraIssues } from "./jira-snapshot";
import { status } from "./project";
import { reviewedEvidence } from "./reviewed-evidence";
import { PROCEDURE_PAGE_ID, docId, pageUrl } from "./confluence";

export const BILLING_GUIDE = {
  id: docId(PROCEDURE_PAGE_ID),
  title: "Invoice review procedure",
  url: pageUrl(PROCEDURE_PAGE_ID),
  description: "The Jira invoice register holds the individual drafts. The delivery manager lists the exceptions, and only Finance approves a draft. When the invoice description and the Jira fields disagree, the draft stays in review until Finance confirms the authoritative values.",
};
export type BillingGuide = { title: string; description: string };

const releaseItems = [
  ["NA-6", "Deployment"],
  ["NA-4", "Dashboard acceptance"],
  ["NA-5", "Regression and reconciliation"],
  ["NA-7", "Access checks"],
] as const;

export function releaseReadiness(live?: LiveSnapshot) {
  const records = live?.tickets ?? jiraIssues;
  const rows = releaseItems.map(([key, name]) => {
    const issue = records.find(ticket => ticket.id === key);
    return { key, name, issueStatus: issue ? status(issue) : null };
  });
  const scheduledDue = (live?.evidence ?? reviewedEvidence)["NA-6"]?.due ?? null;
  return { rows, scheduledDue,
    decision: "Approval unverified",
    nextQuestion: "Can the Release Manager confirm the approved date, who approved the release, and which acceptance gates still need evidence?",
  };
}

export function releaseAssessment(live?: LiveSnapshot) {
  const release = releaseReadiness(live);
  const deployment = release.rows[0];
  const ids = release.rows.filter(row => row.issueStatus !== null).map(row => row.key);
  const prefix = deployment.issueStatus ? "Jira records deployment as " + deployment.issueStatus + ". " : "The snapshot has no NA-6 deployment record. ";
  return {
    ids,
    text: prefix + "The available evidence does not establish an approved launch date. A Jira target or due date alone is not release approval.",
    followUp: release.nextQuestion,
    insufficient: true,
  };
}

export function billingGuide(live?: LiveSnapshot): BillingGuide | undefined {
  return live ? live.billingGuide ?? undefined : BILLING_GUIDE;
}

export function billingGuideContext(live?: LiveSnapshot) {
  const guide = billingGuide(live);
  if (!guide) return "The Confluence billing guide is unavailable for this refresh.";
  return live ? "The Confluence invoice review procedure says only Finance approves a draft, and a draft with conflicting values stays in review; the Jira register provides the individual invoice state." : BILLING_GUIDE.description;
}
