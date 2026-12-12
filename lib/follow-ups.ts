// Ready-to-send follow-up drafts for each attention signal and each decision still waiting.
// Steerdesk never sends them: the manager copies the text, opens an email draft or comments in Jira.
import { jiraProjects } from "./jira-snapshot";
import type { LiveSnapshot } from "./live-snapshot";
import { asOfDay, billingRules, clientFacts, daysBetween, issueKeys, ownerOf } from "./client-facts";
import { portfolioDueDates, portfolioInvoiceConflicts, portfolioSignals } from "./portfolio-logic";
import { portfolioBudget } from "./budget";

export type FollowUp = { key: string; project: string; kind: "Overdue" | "Blocked" | "Billing" | "Decision" | "Release" | "Dependency";
  to: string; email?: string; subject: string; body: string; ids: string[] };

const firstName = (name: string) => name.split(" ")[0];

export function followUps(scope: string, live?: LiveSnapshot): FollowUp[] {
  const day = asOfDay(live);
  const due = portfolioDueDates(live);
  const projects = Object.keys(jiraProjects).filter(key => scope === "all" || key === scope);
  return projects.flatMap(project => {
    const facts = clientFacts(project, live);
    const manager = facts.engagement["delivery manager"] ?? "Delivery manager";
    const sign = "\n\nThanks,\n" + manager;
    const rules = billingRules(project, live);
    const page = facts.pageId ? [facts.pageId] : [];
    const drafts: FollowUp[] = [];
    for (const signal of portfolioSignals(project, live)) {
      const owner = ownerOf(signal.id, live);
      const hello = "Hi " + (owner?.name ? firstName(owner.name) : "team") + ",\n\n";
      if (signal.category === "Overdue") drafts.push({ key: signal.id + "-overdue", project, kind: "Overdue", to: owner?.name ? owner.name + " (" + owner.role + ")" : owner?.role ?? "Issue owner",
        subject: signal.id + " " + signal.title + ": new date needed",
        body: hello + signal.id + " " + signal.title + " was due on " + due[signal.id] + " (" + daysBetween(due[signal.id]!, day) + " days ago) and is still open in Jira. Could you share where it stands and a date you can commit to? If something is blocking you, tell me what you need from me." + sign,
        ids: [signal.id] });
      if (signal.category === "Blocked") drafts.push({ key: signal.id + "-blocked", project, kind: "Blocked", to: owner?.name || owner?.role || "Issue owner",
        subject: signal.id + " is blocked: what do you need?", body: hello + signal.id + " " + signal.title + " is marked Blocked in Jira. What exactly is needed to unblock it, and from whom? I will chase it today." + sign, ids: [signal.id] });
      if (signal.category === "Release review") drafts.push({ key: signal.id + "-release", project, kind: "Release", to: "Release manager",
        subject: facts.name + ": go-live approval", body: "Hi,\n\nThe go-live for " + facts.name + " has no approved date yet. Could you confirm the approved date, who approved it, and which acceptance gates still need evidence?" + sign, ids: [signal.id, ...page] });
      if (signal.category === "Dependency review") drafts.push({ key: signal.id + "-dependency", project, kind: "Dependency", to: facts.engagement["product owner"] ?? "Product owner",
        subject: facts.name + ": is this dependency required?", body: "Hi,\n\n" + signal.title + " (" + signal.id + ") may depend on other work, but no blocking link is recorded in Jira. Could you confirm whether it is a required prerequisite for acceptance?" + sign, ids: [signal.id, ...page] });
    }
    // Billing: one note to Finance per draft in review, and one to the client when a PO is missing.
    const budget = portfolioBudget(project, live).clients[0];
    for (const signal of portfolioSignals(project, live).filter(item => item.category.startsWith("Billing"))) {
      const reasons = [...(portfolioInvoiceConflicts(live)[signal.id] ?? []).map(item => "- " + item), ...(budget?.flags.filter(flag => flag.tone === "warning" && flag.ids.includes(signal.id)).map(flag => "- " + flag.text) ?? [])];
      drafts.push({ key: signal.id + "-finance", project, kind: "Billing", to: "Finance",
        subject: signal.id + " " + facts.name + ": open points before approval",
        body: "Hi,\n\nDraft " + signal.id + " for " + facts.name + " is in review. " + signal.message + (reasons.length ? "\n\nOpen points:\n" + reasons.join("\n") : "") + "\n\nCould you confirm the authoritative values so we can approve and send it?" + sign,
        ids: [signal.id, project + "-1"] });
    }
    if (budget?.flags.some(flag => /PO number/i.test(flag.text)) && rules["billing contact"]) drafts.push({ key: project + "-po", project, kind: "Billing", to: "Client billing contact", email: rules["billing contact"],
      subject: facts.name + ": PO number for the next invoice", body: "Hello,\n\nYour invoices need a PO number, and we have not received it yet. Could you send it so we can issue the invoice on time?" + sign, ids: [project + "-1"] });
    for (const row of facts.decisions.filter(item => /not decided|^open$|approval not recorded/i.test(item.state.trim()))) {
      const who = facts.engagement["client sponsor"] ?? facts.engagement["product owner"] ?? "Client sponsor";
      drafts.push({ key: project + "-decision-" + row.date + row.decision.slice(0, 20), project, kind: "Decision", to: who,
        subject: facts.name + ": decision needed", body: "Hello,\n\nWe still need a decision on: " + row.decision + " It has been open since " + row.date + " (" + daysBetween(row.date, day) + " days). Could we agree it this week, or should I set up a short call?" + sign,
        ids: [...issueKeys(row.decision + " " + row.record), ...page] });
    }
    return drafts;
  });
}

export type MailDraft = Pick<FollowUp, "email" | "subject" | "body">;
export const mailtoUrl = (draft: MailDraft) => "mailto:" + (draft.email ?? "") + "?" + new URLSearchParams({ subject: draft.subject, body: draft.body }).toString().replace(/\+/g, "%20");
const mailQuery = (params: Record<string, string>) => new URLSearchParams(params).toString().replace(/\+/g, "%20");
// Web mail compose links, for people without a desktop mail program set up for mailto links.
export const gmailUrl = (draft: MailDraft) => "https://mail.google.com/mail/?" + mailQuery({ view: "cm", fs: "1", to: draft.email ?? "", su: draft.subject, body: draft.body });
export const outlookMailUrl = (draft: MailDraft) => "https://outlook.office.com/mail/deeplink/compose?" + mailQuery({ to: draft.email ?? "", subject: draft.subject, body: draft.body });
