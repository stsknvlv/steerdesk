"use client";

import "./portfolio-design.css";
import { CalendarPlus, ClipboardCheck, MessageSquareText, PhoneCall, ScanSearch, Timer, Compass, LibraryBig, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, ChevronDown, CircleAlert, CircleCheck, CircleHelp, ClipboardList, Clock3, GitBranch, Layers3, LayoutDashboard, Link2, ListChecks, ReceiptText, RefreshCw, Rocket, Send, Sparkles, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { jiraProjects, jiraSnapshot } from "../lib/jira-snapshot";
import { dependencySignal, portfolioDocs, portfolioDocsAt, healthyDemoProject, nextStep, portfolio, portfolioDueDates, portfolioInvoiceConflicts, portfolioInvoices, portfolioSignals, releaseSignal } from "../lib/portfolio-logic";
import { reviewedEvidence } from "../lib/reviewed-evidence";
import type { LiveSnapshot } from "../lib/live-snapshot";
import { type ManagerDecision, type Signal } from "../lib/manager-signals";
import { BILLING_GUIDE, billingGuide, releaseReadiness } from "../lib/decision-evidence";
import { atlasDependencies } from "../lib/atlas-dependencies";
import { CONFLUENCE_SPACE, docId, docsForScope } from "../lib/confluence";
import TimeCheckView from "./time-check-view";
import { callDraft, googleCalendarUrl, outlookCalendarUrl } from "../lib/calendar-links";
import { billingSummary } from "../lib/northwind-billing";
import { projectPriority, type ProjectSort } from "../lib/portfolio-priority";
import { status } from "../lib/project";
import { LiveUpdatesCard, AssistantActions, BudgetPanel, CallPrepView, DataCheckView, FollowUpsView, MorningBriefing, ReviewPointer, WeeklyStatusView, useBaseline } from "./manager-tools";
import { assistantAnswer, assistantPromptsFor, type AssistantAnswer } from "../lib/assistant";

// A note belongs to one issue and one kind of review, so a release note does not replace an overdue note on the same issue.
const sameSignal = (a: Signal, b: Signal) => a.id === b.id && a.category === b.category;
const scrollToTop = () => {
  try { window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }); } catch { window.scrollTo(0, 0); }
};

const jira = "https://stsknvlv.atlassian.net/browse/";
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });
// Time check comes last: the estimated time saved, and a timer to measure it. It also opens at /?view=time-check.
const sections = ["Overview", "AI Assistant", "Weekly status", "Call prep", "Follow-ups", "Billing", "Data check", "Sources", "Time check"] as const;
type Section = typeof sections[number];
const sectionIcons: Record<Section, LucideIcon> = { Overview: LayoutDashboard, "Weekly status": ClipboardCheck, "Call prep": PhoneCall, "Follow-ups": MessageSquareText, "Data check": ScanSearch, "AI Assistant": Sparkles, Sources: LibraryBig, "Time check": Timer, Billing: ReceiptText };

function SectionHeading({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return <h2 className="iconHeading"><span><Icon size={17} aria-hidden="true"/></span>{title}</h2>;
}

function StatusMark({ value, quiet = false }: { value: string; quiet?: boolean }) {
  const tone = quiet ? "neutral" : /done|ready to approve/i.test(value) ? "success" : /blocked|overdue|conflict|review required|gap/i.test(value) ? "warning"
    : /progress|needs review/i.test(value) ? "active" : "neutral";
  const Icon = tone === "success" ? CircleCheck : tone === "warning" ? CircleAlert : tone === "active" ? Clock3 : CircleHelp;
  return <span className={"statusMark " + tone}><Icon size={13} aria-hidden="true"/>{value}</span>;
}

// Jira and Confluence descriptions arrive as light Markdown. Render headings, bold text, bullets and links instead of raw symbols.
function inlineMarkdown(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g).map((part, index) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    return part.replace(/\*\*|__/g, "");
  });
}
const bullet = /^[-*•]\s+/;
const heading = /^#{1,6}\s+/;
const numbered = /^\d+\.\s+/;
// Status lozenges from Confluence tables: green for a recorded decision, red for a problem, neutral for open items.
const docStates: Record<string, string> = { Decided: "decided", High: "problem", Open: "open", Medium: "open", "Not decided": "open",
  Conditional: "open", Unconfirmed: "open", "Approval not recorded": "problem", "Draft, not approved": "open" };
const tableCells = (line: string) => line.replace(/^\|\s*|\s*\|$/g, "").split(/\s*\|\s*/);
// Decision and task items from Confluence start with their state, shown as a small tag.
function listItem(text: string) {
  const state = text.match(/^(Decided|Open|To do|Done):\s+/);
  return state ? <><span className={"docTag " + state[1].toLowerCase().replace(" ", "")}>{state[1]}</span>{inlineMarkdown(text.slice(state[0].length))}</> : inlineMarkdown(text);
}
// `attention` marks lines that need action: a soft red background makes the eye land on them first.
function SourceText({ text, attention = [] }: { text: string; attention?: RegExp[] }) {
  const needs = (line: string) => attention.some(pattern => pattern.test(line.replace(/\*\*/g, "")));
  const blocks = text.replace(/\r/g, "").split(/\n\s*\n/).map(block => block.trim()).filter(Boolean);
  return <div className="sourceText">{blocks.map((block, index) => {
    const lines = block.split("\n").map(line => line.trim()).filter(Boolean);
    if (lines.every(line => line.startsWith(">"))) return <div className="sourceNote" key={index}>{lines.map(line => line.replace(/^>\s?/, "")).filter(Boolean).map((line, i) => <p key={i}>{inlineMarkdown(line)}</p>)}</div>;
    if (lines.length >= 2 && lines.every(line => line.startsWith("|")) && /^\|[\s|:-]+\|$/.test(lines[1])) {
      const [head, , ...rows] = lines;
      return <div className="tableWrap" key={index}><table><thead><tr>{tableCells(head).map((cell, i) => <th key={i}>{inlineMarkdown(cell)}</th>)}</tr></thead>
        <tbody>{rows.map((row, r) => <tr key={r}>{tableCells(row).map((cell, i) => <td key={i}>{docStates[cell] ? <span className={"docTag " + docStates[cell]}>{cell}</span> : inlineMarkdown(cell)}</td>)}</tr>)}</tbody></table></div>;
    }
    if (lines.every(line => numbered.test(line))) return <ol key={index}>{lines.map((line, i) => <li key={i}>{inlineMarkdown(line.replace(numbered, ""))}</li>)}</ol>;
    if (lines.every(line => bullet.test(line))) return <ul key={index}>{lines.map((line, i) => <li key={i}>{listItem(line.replace(bullet, ""))}</li>)}</ul>;
    if (lines.length === 1 && heading.test(lines[0])) return <h4 key={index}>{inlineMarkdown(lines[0].replace(heading, ""))}</h4>;
    const whole = needs(lines[0]) && /^\*\*[^*]+\*\*$/.test(lines[0]);
    return <p key={index} className={whole ? "attentionLine" : undefined}>{lines.map((line, i) => <span key={i} className={"textLine" + (!whole && needs(line) ? " attentionLine" : "")}>{bullet.test(line) ? "• " : ""}{inlineMarkdown(line.replace(heading, "").replace(bullet, ""))}</span>)}</p>;
  })}</div>;
}

// Opens a prefilled call draft in the viewer's own calendar. Steerdesk never creates the event itself.
function ScheduleCall({ signal, projectName, step, sources }: { signal: Signal; projectName: string; step: string; sources: string[] }) {
  const [open, setOpen] = useState(false);
  const draft = callDraft(signal, projectName, step, sources);
  return <div className="scheduleCall">
    <button className="secondary" type="button" aria-expanded={open} onClick={() => setOpen(!open)}><CalendarPlus size={16} aria-hidden="true"/>Schedule a call<ChevronDown size={14} aria-hidden="true"/></button>
    {open && <div className="scheduleMenu" role="menu">
      <p>Opens a draft in your calendar: next working day, 10:00, 30 minutes. Add participants and save it there.</p>
      <a role="menuitem" href={googleCalendarUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}><ArrowUpRight size={14} aria-hidden="true"/>Google Calendar</a>
      <a role="menuitem" href={outlookCalendarUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}><ArrowUpRight size={14} aria-hidden="true"/>Outlook</a>
    </div>}
  </div>;
}

function IssueLink({ id }: { id: string }) {
  return <a className="textButton" href={jira + id} target="_blank" rel="noreferrer"><Link2 size={14} aria-hidden="true"/>{id}</a>;
}

export default function PortfolioView() {
  const [scope, setScope] = useState("all");
  // The section survives a change of project, so "Open draft" in Weekly status stays in Weekly status.
  const [view, setView] = useState<Section>("Overview");
  // Jira refresh works only on this computer, so a shared link does not show a button that cannot work.
  const [local, setLocal] = useState(false);
  useEffect(() => {
    setLocal(["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname));
    if (new URLSearchParams(window.location.search).get("view") === "time-check") setView("Time check");
  }, []);
  const [sortOrder, setSortOrder] = useState<ProjectSort>("attention");
  const [decisions, setDecisions] = useState<ManagerDecision[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("deliveryflow-manager-notes-v1") ?? "[]");
      if (Array.isArray(saved)) setDecisions(saved.filter(row => row?.signal && typeof row.text === "string"));
    } catch { /* Local storage is optional. */ }
  }, []);
  function saveDecision(decision: ManagerDecision) {
    const next = [decision, ...decisions.filter(item => !sameSignal(item.signal, decision.signal))];
    setDecisions(next);
    try { localStorage.setItem("deliveryflow-manager-notes-v1", JSON.stringify(next)); }
    catch { /* Notes remain available for this session. */ }
  }
  const [live, setLive] = useState<LiveSnapshot>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function refresh() {
    setBusy(true);
    setMessage("");
    try {
      const result = await fetch("/api/jira-refresh", { method: "POST" });
      if (!result.ok) throw new Error((await result.json()).error);
      setLive(await result.json());
      setMessage("Jira snapshot refreshed.");
    } catch (error) {
      setMessage((error as Error).message || "Refresh did not complete. The previous snapshot is available.");
    } finally { setBusy(false); }
  }
  return <PortfolioScope local={local} key={scope + (live?.at ?? "")} view={view} setView={setView} scope={scope} setScope={setScope} sortOrder={sortOrder} setSortOrder={setSortOrder} live={live} decisions={decisions} saveDecision={saveDecision} refresh={refresh} busy={busy} message={message}/>;
}

function PortfolioScope({ local, view, setView, scope, setScope, sortOrder, setSortOrder, live, decisions, saveDecision, refresh, busy, message }: { local: boolean; view: Section; setView: (value: Section) => void; scope: string; setScope: (value: string) => void; sortOrder: ProjectSort; setSortOrder: (value: ProjectSort) => void; live?: LiveSnapshot; decisions: ManagerDecision[]; saveDecision: (value: ManagerDecision) => void; refresh: () => void; busy: boolean; message: string }) {
  const [question, setQuestion] = useState("");
  const [chat, setChat] = useState<{ id: number; question: string; answer?: AssistantAnswer }[]>([]);
  const chatEnd = useRef<HTMLDivElement>(null);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [chat]);
  const { baseline } = useBaseline(live);
  // A new project or section starts at the top, so its heading and "All projects" are visible.
  useEffect(scrollToTop, [view]);
  // On a narrow screen the menu is one scrolling row, so keep the current section in sight.
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>(".sidebar nav");
    const current = nav?.querySelector<HTMLElement>(".selected");
    if (nav && current) nav.scrollLeft = current.offsetLeft - nav.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
  }, [view]);
  const [selected, setSelected] = useState("");
  const [reviewing, setReviewing] = useState<Signal>();
  const [nextAction, setNextAction] = useState("");
  const [notice, setNotice] = useState("");
  const { name, tickets, metrics } = portfolio(scope, live);
  const guide = billingGuide(live);
  const invoiceConflicts = portfolioInvoiceConflicts(live);
  const records = live?.evidence ?? reviewedEvidence;
  const visibleInvoices = portfolioInvoices(live).filter(row => scope === "all" || row[1] === scope);
  const dueDates = portfolioDueDates(live);
  const signals = portfolioSignals(scope, live);
  const primarySignal = scope === "all" ? undefined : signals[0];
  const [expanded, setExpanded] = useState(false);
  const inScope = decisions.filter(({ signal }) => scope === "all" || signal.project === scope);
  const allTickets = portfolio("all", live).tickets;
  function review(signal: Signal, suggestion = "") {
    setReviewing(signal);
    setNotice("");
    setNextAction(inScope.find(item => sameSignal(item.signal, signal))?.text ?? suggestion);
  }
  const release = scope === "NA" ? releaseReadiness(live) : undefined;
  const atlas = scope === "AMC" ? atlasDependencies(live) : undefined;
  const atlasPortal = atlas ? dependencySignal(live) : undefined;
  const deployment = release ? releaseSignal(live) : undefined;
  const detail = allTickets.find(ticket => ticket.id === selected);
  const docs = portfolioDocs(live);
  const [sourceId, setSourceId] = useState("");
  // On a narrow screen the reader sits below the list, so bring it into view after a choice.
  function showSource(id: string) {
    setSourceId(id);
    if (window.matchMedia("(max-width: 800px)").matches) requestAnimationFrame(() => document.querySelector(".sourceReader")?.scrollIntoView({ block: "start" }));
  }
  const scopedDocs = docsForScope(docs, scope);
  const scopedIssues = [...tickets.map(ticket => ticket.id), ...portfolioInvoices(live).filter(row => scope === "all" || row[1] === scope).map(row => row[0])];
  const defaultSource = scopedDocs.find(doc => doc.kind === (scope === "all" ? "home" : "client")) ?? scopedDocs[0];
  const activeSource = sourceId || (defaultSource ? docId(defaultSource.id) : scopedIssues[0] ?? "");
  const docsAt = portfolioDocsAt(live);
  const docFor = (id: string) => docs.find(doc => docId(doc.id) === id);
  const allInvoices = portfolioInvoices(live);
  const invoiceFor = (id: string) => allInvoices.find(row => row[0] === id);
  const known = (id: string) => Boolean(docFor(id)) || Object.hasOwn(records, id) || allTickets.some(ticket => ticket.id === id) || Boolean(invoiceFor(id));
  const evidenceButton = (id: string) => known(id)
    ? <button className="sourcePill" key={id} title={docFor(id)?.title ?? id} aria-pressed={selected === id} onClick={() => setSelected(current => current === id ? "" : id)}>{id.startsWith("CONF-") ? <BookOpen size={14} aria-hidden="true"/> : <Link2 size={14} aria-hidden="true"/>}<span>{docFor(id)?.title ?? id}</span></button>
    : <IssueLink key={id} id={id}/>;
  // One renderer for a Confluence page or a Jira issue, used by the source panel and the Sources section.
  // Source lines for a calendar draft: title and a link the participants can open.
  const callSources = (ids: string[]) => ids.map(id => { const doc = docFor(id); return doc ? doc.title + ": " + doc.url : id + " " + sourceTitle(id) + ": " + jira + id; });
  // Lines to highlight in an issue: the description side of each recorded conflict, and the review notes and next action of a flagged invoice.
  function attentionFor(id: string): RegExp[] {
    const conflicts = invoiceConflicts[id] ?? [];
    const flagged = signals.some(signal => signal.id === id && signal.category.startsWith("Billing")) || conflicts.length > 0;
    return [
      ...(conflicts.some(item => /approval field/.test(item)) ? [/^Invoice status:/] : []),
      ...(conflicts.some(item => /cap/.test(item)) ? [/period cap/i] : []),
      ...(conflicts.some(item => /PO field/.test(item)) ? [/required PO number is missing|obtain the required PO/i] : []),
      ...(flagged ? [/^Review notes$/, /^Next action$/] : []),
    ];
  }
  function sourceTitle(id: string) {
    const invoice = invoiceFor(id);
    return docFor(id)?.title ?? allTickets.find(ticket => ticket.id === id)?.title ?? (Object.hasOwn(records, id) ? records[id].title
      : invoice ? "Draft invoice " + id + (jiraProjects[invoice[1]] ? " · " + jiraProjects[invoice[1]] : "") : id);
  }
  function sourceContent(id: string) {
    const doc = docFor(id);
    if (doc) return <>
      <p className="sourceMeta"><BookOpen size={14} aria-hidden="true"/>Confluence · {CONFLUENCE_SPACE.name}{docsAt ? (live ? " · read " : " · saved snapshot ") + docsAt.slice(0, 16).replace("T", " ") + " UTC" : ""}</p>
      <SourceText text={doc.body}/>
      <p className="externalLink"><a className="textButton" href={doc.url} target="_blank" rel="noreferrer"><ArrowUpRight size={15} aria-hidden="true"/>Open in Confluence</a><small>Requires access to the Atlassian workspace</small></p>
    </>;
    const ticket = allTickets.find(item => item.id === id);
    const invoice = invoiceFor(id);
    const record = Object.hasOwn(records, id) ? records[id] : undefined;
    return <>
      <p className="sourceMeta"><Link2 size={14} aria-hidden="true"/>Jira · {id}{ticket ? " · " + status(ticket) : ""}{dueDates[id] ? " · due " + dueDates[id] : ""}</p>
      {/contract reference/i.test(ticket?.title ?? "") && <p className="sourceNote">A reference record with the contract terms. Done means the terms are recorded; any open problem is in the item that cited this record.</p>}
      {invoice && <ul className="registerFields"><li><strong>Client:</strong> {jiraProjects[invoice[1]] ?? (invoice[1] || "Unavailable")}</li><li><strong>Amount:</strong> {invoice[2] === null ? "Unavailable" : money.format(invoice[2])}</li><li><strong>Approval state:</strong> <StatusMark value={invoice[3]}/></li>{(invoiceConflicts[id] ?? []).map(item => <li className="attentionLine" key={item}><strong>Conflict:</strong> {item}</li>)}</ul>}
      {record?.description ? <SourceText text={(record as { display?: string }).display || record.description} attention={attentionFor(id)}/> : !ticket && <p>{invoice ? "The saved snapshot holds the register fields for this draft. Refresh from Jira to read its full description." : "Open the Jira record for the original register entry."}</p>}
      {ticket && ticket.history.length > 0 && <><h4 className="subHeading">Status history</h4>{ticket.history.map((entry, index) => <div className="history" key={index}><StatusMark value={entry.status}/><time dateTime={entry.at}>{entry.at.slice(0, 16).replace("T", " ") + " UTC"}{!live && ticket.id.startsWith(healthyDemoProject + "-") && entry.at === jiraSnapshot ? " · Demo transition" : ""}</time></div>)}</>}
      <p className="externalLink"><a className="textButton" href={jira + id} target="_blank" rel="noreferrer"><ArrowUpRight size={15} aria-hidden="true"/>Open {id} in Jira</a><small>Requires access to the Atlassian workspace</small></p>
    </>;
  }

  const [thinking, setThinking] = useState(false);
  const askCount = useRef(0);
  // Claude answers from the saved snapshot and sees the last few turns, so follow-up questions work.
  // Refreshed Jira data stays with the local rules, which read it directly.
  async function ask(value: string) {
    if (!value || thinking) return;
    const id = ++askCount.current;
    setQuestion("");
    const local = assistantAnswer(scope, value, live, baseline);
    const history = chat.filter(turn => turn.answer).slice(-6).map(turn => ({ question: turn.question, answer: [turn.answer!.text, ...(turn.answer!.lines ?? [])].join("\n") }));
    const put = (answer: AssistantAnswer) => setChat(list => list.map(turn => turn.id === id ? { ...turn, answer } : turn));
    setChat(list => [...list, { id, question: value }]);
    if (live) { put({ ...local, engine: "Local rules" }); return; }
    setThinking(true);
    try {
      const response = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: value, scope, history }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      put({ text: data.text, lines: data.points, ids: data.ids, insufficient: data.insufficient, followUp: data.followUp, actions: data.actions, open: data.actions?.length ? undefined : local.open,
        engine: data.modelName + " · " + (data.elapsedMs / 1000).toFixed(1) + " s" });
    } catch {
      put({ ...local, engine: "Local rules (Claude unavailable)" });
    } finally {
      if (id === askCount.current) setThinking(false);
    }
  }
  // Sources: Confluence and Jira on separate tabs, each grouped by client. The group holding the open source starts expanded.
  const [sourceTab, setSourceTab] = useState<"confluence" | "jira">("confluence");
  const clientKeys = Object.keys(jiraProjects);
  const docGroups = [{ key: "general", label: "Procedures and overview", items: scopedDocs.filter(doc => !doc.project || !jiraProjects[doc.project]) },
    ...clientKeys.map(key => ({ key, label: jiraProjects[key], items: scopedDocs.filter(doc => doc.project === key) }))]
    .filter(group => group.items.length).map((group, index, all) => ({ ...group, open: all.length === 1 || group.items.some(doc => docId(doc.id) === activeSource) || (index === 0 && !all.some(other => other.items.some(doc => docId(doc.id) === activeSource))) }));
  const issueGroups = [...clientKeys.map(key => ({ key, label: jiraProjects[key] + " · " + key, items: scopedIssues.filter(id => id.startsWith(key + "-")) })),
    { key: "INV", label: "Invoice drafts · INV", items: scopedIssues.filter(id => id.startsWith("INV-")) }]
    .filter(group => group.items.length).map((group, index, all) => ({ ...group, open: all.length === 1 || group.items.includes(activeSource) || (index === 0 && !all.some(other => other.items.includes(activeSource))) }));
  function newChat() { askCount.current += 1; setChat([]); setThinking(false); }
  function renderAnswer(answer: AssistantAnswer) {
    const followUpSignal = answer.followUp ? answer.signal : undefined;
    return <div className="answer chatAnswer"><h3 className="answerHeading">{answer.insufficient ? <CircleAlert size={17} aria-hidden="true"/> : <CircleCheck size={17} aria-hidden="true"/>}{answer.insufficient ? "Not confirmed by the sources" : "Project answer"}</h3><small className="answerEngine">Answered by {answer.engine}</small><p>{answer.text}</p>{answer.lines && answer.lines.length > 0 && <ul className="answerLines">{answer.lines.map((line, index) => <li key={index}>{line}</li>)}</ul>}{answer.open && <div className="actions answerActions"><button className="primary" onClick={() => { const { view: section, project } = answer.open!; setView(section); if (project && project !== scope) setScope(project); }}><ArrowRight size={15} aria-hidden="true"/>Open {answer.open.view}</button></div>}{answer.actions && answer.actions.length > 0 && <AssistantActions actions={answer.actions} open={(section, project) => { setView(section as Section); if (project && project !== scope) setScope(project); }}/>}{answer.ids.length > 0 && <div className="answerGroup"><strong>Sources</strong><div className="pills">{answer.ids.map(evidenceButton)}</div></div>}{answer.followUp && <div className="answerGroup"><strong>Next step</strong><p>{answer.followUp}</p></div>}{followUpSignal && <div className="actions answerActions"><button className="secondary" onClick={() => review(followUpSignal, answer.followUp)}>Review suggested follow-up</button><ScheduleCall signal={followUpSignal} projectName={jiraProjects[followUpSignal.project] ?? name} step={answer.followUp ?? nextStep[followUpSignal.category]} sources={callSources(answer.ids)}/></div>}</div>;
  }

  return <div className="shell portfolioShell">
    <aside className="sidebar">
      <div className="brand portfolioBrand"><span className="brandIcon"><Compass size={19} aria-hidden="true"/></span><div>Steerdesk</div></div>
      <div className="workspace"><ClipboardList size={18} aria-hidden="true"/><div><strong>Jira client portfolio</strong><small>Six demo clients</small></div></div>
      <nav aria-label="Workspace">{sections.map(section => { const Icon = sectionIcons[section]; return <button key={section} className={section === view ? "selected" : ""} aria-current={section === view ? "page" : undefined} onClick={() => setView(section)}><Icon size={18} aria-hidden="true"/>{section}</button>; })}</nav>
    </aside>
    <main>
      <div className="top"><span>Workspace / {view}</span><span className={"mode" + (live ? " modeLive" : "")}>{live ? "Refreshed from Jira · " + live.at.slice(0, 16).replace("T", " ") + " UTC" : "Saved snapshot · " + jiraSnapshot.slice(0, 10)}</span></div>
      <div className="content portfolioTransition" key={view}>
        {notice && <div className="noticeActions"><p role="status">{notice}</p>{view !== "Weekly status" && <button className="textButton" onClick={() => setView("Weekly status")}><ClipboardCheck size={15} aria-hidden="true"/>Open weekly status</button>}</div>}
        {scope !== "all" && view !== "Time check" && <div><button className="secondary" onClick={() => setScope("all")}><ArrowLeft size={16} aria-hidden="true"/>All projects</button></div>}
        {/* Time check is about the whole portfolio, so it has no client picker. */}
        {view !== "Time check" && <header className={"heading" + (view === "Overview" ? "" : " compactHeading")}><div><h1>{name}</h1><p className="dataSource">{live
            ? "Fictional projects · Refreshed from Jira at " + live.at.slice(0, 16).replace("T", " ") + " UTC. Kept in this page until it reloads."
            : "Fictional projects · Saved Jira snapshot from " + jiraSnapshot.slice(0, 16).replace("T", " ") + " UTC."}</p></div>
          <div className="headingTools">
            <label>Project <select className="secondary" value={scope} onChange={event => setScope(event.target.value)}><option value="all">All six clients</option>{Object.entries(jiraProjects).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            {local && <button className="secondary" onClick={refresh} disabled={busy}><RefreshCw size={16} className={busy ? "refreshingIcon" : undefined} aria-hidden="true"/>{busy ? "Refreshing Jira…" : "Refresh from Jira"}</button>}
            {message && <small role="status">{message}</small>}
          </div>
        </header>}
        {!live && scope === healthyDemoProject && <p className="card panel">Demo scenario: Summit is shown with all tasks complete.</p>}
        {reviewing && <form className="card panel" onSubmit={event => {
          event.preventDefault();
          if (!nextAction.trim()) return;
          saveDecision({ signal: reviewing, text: nextAction.trim() });
          setNotice("Review note saved for " + reviewing.id + " · " + reviewing.category + ". It will appear in the " + name + " weekly status.");
          setReviewing(undefined);
          scrollToTop();
        }}>
          <SectionHeading icon={ClipboardList} title={"Review " + reviewing.id}/><p>Saved in this browser and added to the client's weekly status.</p>
          <div className="ask"><input aria-label="Next action" autoFocus required maxLength={350} value={nextAction} onChange={event => setNextAction(event.target.value)}/>
          <button className="primary" disabled={!nextAction.trim()}>Save review note</button><button className="secondary" type="button" onClick={() => setReviewing(undefined)}>Cancel</button></div>
        </form>}
        {view === "Overview" && <>
          <ReviewPointer live={live} open={() => setView("Weekly status")}/>
          {scope === "all" && <MorningBriefing live={live} source={evidenceButton} open={(section, project) => { setView(section); if (project) setScope(project); }}/>}
          {scope === "all" && <LiveUpdatesCard live={live}/>}
          {primarySignal && <section className="card panel priorityFocus"><div className="sectionTitle"><SectionHeading icon={CircleAlert} title="Review first"/><StatusMark value={primarySignal.category}/></div>
            <h3>{primarySignal.title}</h3><p>{primarySignal.message}</p><p className="nextStep"><strong>Next step</strong> {nextStep[primarySignal.category]}</p><div className="actions">
              <button className="secondary" onClick={() => setSelected(primarySignal.id)}><Link2 size={16} aria-hidden="true"/>Open {primarySignal.id}</button>
              <ScheduleCall signal={primarySignal} projectName={name} step={nextStep[primarySignal.category]} sources={callSources([primarySignal.id])}/>
              <button className="primary" onClick={() => review(primarySignal, nextStep[primarySignal.category])}><ClipboardList size={16} aria-hidden="true"/>{inScope.some(item => sameSignal(item.signal, primarySignal)) ? "Edit next step" : "Record next step"}</button>
            </div>
          </section>}
          {release && <section className="card panel"><div className="sectionTitle"><div><SectionHeading icon={Rocket} title="Release readiness"/><p className="decisionLine"><StatusMark value={release.decision}/>The status of each work item is shown below.</p></div>
            {deployment && <button className="secondary" onClick={() => review(deployment, release.nextQuestion)}>{inScope.some(item => sameSignal(item.signal, deployment)) ? "Edit release note" : "Review release decision"}</button>}
          </div>
            {release.scheduledDue && <p>Jira due date · {release.scheduledDue}</p>}
            <div className="tableWrap"><table><thead><tr><th>Area to verify</th><th>Jira status</th><th>Source</th></tr></thead><tbody>
            {release.rows.map(row => <tr key={row.key}><td>{row.name}</td><td><StatusMark value={row.issueStatus ?? "Unavailable"}/></td><td>{row.issueStatus ? <button className="textButton" onClick={() => setSelected(row.key)}>{row.key}</button> : "Unavailable"}</td></tr>)}
            </tbody></table></div><p>{release.nextQuestion}</p>
          </section>}
          {atlas && <section className="card panel"><div className="sectionTitle"><div><SectionHeading icon={GitBranch} title="ERP and portal dependencies"/><p>{atlas.state}. {atlas.text}</p></div>
            {atlasPortal && <button className="secondary" onClick={() => review(atlasPortal, atlas.followUp)}>{inScope.some(item => sameSignal(item.signal, atlasPortal)) ? "Edit dependency note" : "Review portal dependency"}</button>}
          </div><div className="tableWrap"><table><thead><tr><th>Work</th><th>Jira status</th><th>Source</th><th>Recorded links</th></tr></thead><tbody>
            {atlas.rows.map(row => <tr key={row.key}><td>{row.title}</td><td><StatusMark value={row.status ?? "Unavailable"}/></td><td>{row.status ? <button className="textButton" onClick={() => setSelected(row.key)}>{row.key}</button> : "Unavailable"}</td><td>{row.links === undefined ? "Unavailable" : row.links.length ? row.links.map((link,index) => <div key={link.issue + index}>{link.relation} <IssueLink id={link.issue}/></div>) : "None"}</td></tr>)}
          </tbody></table></div><p>{atlas.followUp}</p></section>}
          {scope === "all" && <section className="portfolioProjects"><div className="sectionTitle">
            <SectionHeading icon={Layers3} title="Client projects"/>
            <label className="portfolioSort">Sort by <select className="secondary" value={sortOrder} onChange={event => setSortOrder(event.target.value as ProjectSort)}>
              <option value="attention">Needs attention</option>
              <option value="open">Most open tasks</option>
              <option value="completed">Most completed tasks</option>
              <option value="completion">Lowest completion</option>
            </select></label>
          </div><div className="projectGrid">{projectPriority(Object.entries(jiraProjects).map(([key,name]) => {
            const { metrics } = portfolio(key, live);
            return { key, name, done: metrics.done, total: metrics.total };
          }), signals, sortOrder).map(project => {
            const signal = signals.find(item => item.project === project.key);
            const tone = project.urgent ? "urgent" : project.attention >= 2 ? "elevated" : project.attention ? "attention" : "clear";
            const Badge = project.attention ? CircleAlert : CircleCheck;
            const complete = project.total > 0 && project.open === 0;
            const priorityLabel = tone === "urgent" ? "Urgent" : tone === "elevated" ? "Higher priority" : tone === "attention" ? "Review" : complete ? "All tasks complete" : "No signals";
            return <button className={"projectTile projectPriority " + tone + (tone === "clear" && complete ? " completeProject" : "")} key={project.key} onClick={() => setScope(project.key)}>
              <span className="projectTileTop"><span className="projectMonogram">{project.key}</span><ArrowUpRight size={18} aria-hidden="true"/></span>
              <strong>{project.name}</strong>{!live && project.key === healthyDemoProject && <small className="demoCardLabel">Demo scenario</small>}
              <span className="projectAttention"><Badge size={15} aria-hidden="true"/>{priorityLabel}{project.attention > 0 && " · " + project.attention + " to review"}</span>
              {signal && <span className="projectReason">{signal.category} · {signal.id}</span>}
              <span className="projectMeta">{project.done} complete <span>·</span> {project.open} open</span>
              <span className="projectTrack" aria-hidden="true"><span style={{ width: 100 * (project.completion ?? 0) + "%" }}/></span>
            </button>;
          })}</div></section>}
          {scope !== "all" && <section className="card panel"><div className="sectionTitle"><SectionHeading icon={BookOpen} title="Project documentation"/><button className="secondary" onClick={() => setView("Sources")}><LibraryBig size={16} aria-hidden="true"/>All sources</button></div>
            {scopedDocs.filter(doc => doc.project === scope).length ? <div className="pills">{scopedDocs.filter(doc => doc.project === scope).map(doc => evidenceButton(docId(doc.id)))}</div>
              : <p>{live ? "Confluence pages are unavailable for this refresh." : "No Confluence pages are recorded for this project."}</p>}
          </section>}
          {scope !== "all" && <section className="card panel"><div className="sectionTitle"><SectionHeading icon={CircleAlert} title="Needs attention"/>{signals.length > 5 && <button className="secondary" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}><ChevronDown size={16} aria-hidden="true"/>{expanded ? "Show fewer" : "Show all " + signals.length}</button>}</div><p>Evidence recorded in the selected snapshot.</p>

            {signals.length ? <div className="tableWrap"><table><thead><tr><th>Signal</th><th>Source</th><th>Evidence</th><th>Action</th></tr></thead><tbody>
              {(expanded ? signals : signals.slice(0, 5)).map(signal => <tr key={signal.id + signal.category}><td><StatusMark value={signal.category}/></td><td><button className="textButton" onClick={() => setSelected(signal.id)}>{signal.id}</button></td><td><strong>{signal.title}</strong><p>{signal.message}</p></td><td><button className="secondary" onClick={() => review(signal, nextStep[signal.category])} aria-label={"Review " + signal.id}>{inScope.some(item => sameSignal(item.signal, signal)) ? "Edit note" : "Review"}</button></td></tr>)}
            </tbody></table></div> : <p>No attention signals were found in this scope.</p>}
          </section>}

          {scope !== "all" && <section className="card panel"><SectionHeading icon={ListChecks} title="Project issues"/>
            <div className="tableWrap"><table><thead><tr><th>Issue</th><th>Summary</th><th>Status</th></tr></thead><tbody>{tickets.map(ticket => <tr key={ticket.id}><td><button className="textButton" onClick={() => setSelected(ticket.id)}>{ticket.id}</button></td><td>{ticket.title}</td><td><StatusMark value={status(ticket)}/></td></tr>)}</tbody></table></div></section>}
        </>}
        {view === "AI Assistant" && <section className="card panel">
          <SectionHeading icon={Sparkles} title="Ask about delivery"/><p>Claude reads the saved Jira and Confluence snapshot and answers with sources. Questions and that snapshot are sent to the Anthropic API. If Claude is unavailable, the local rules answer instead.</p>
          {chat.length > 0 && <div className="chatThread" aria-live="polite">
            <div className="chatHeader"><small>{chat.length} {chat.length === 1 ? "question" : "questions"} in this chat</small><button className="secondary" onClick={newChat}>New chat</button></div>
            {chat.map(turn => <div key={turn.id} className="chatTurn"><p className="chatQuestion">{turn.question}</p>
              {turn.answer ? renderAnswer(turn.answer) : <p className="answerPending" role="status"><Sparkles size={15} aria-hidden="true"/>Claude is reading the sources…</p>}</div>)}
            <div ref={chatEnd}/>
          </div>}
          <form className="ask" onSubmit={event => { event.preventDefault(); ask(question.trim()); }}><input aria-label="Project question" value={question} onChange={event => setQuestion(event.target.value)} maxLength={500} placeholder={chat.length ? "Ask a follow-up question…" : "Ask about a release, dependency or invoice…"}/><button className="primary" disabled={!question.trim() || thinking}><Send size={15} aria-hidden="true"/>Ask</button></form>
                    <div className="suggestions chatSuggestions">{assistantPromptsFor(scope).map(prompt => <button key={prompt} onClick={() => ask(prompt)}><ArrowRight size={14} aria-hidden="true"/>{prompt}</button>)}</div>
        </section>}
        {(view === "Weekly status" || view === "Call prep" || view === "Follow-ups" || view === "Data check") && (() => {
          const props = { scope, live, setScope, source: evidenceButton, notes: inScope };
          return view === "Weekly status" ? <WeeklyStatusView {...props}/> : view === "Call prep" ? <CallPrepView {...props}/> : view === "Follow-ups" ? <FollowUpsView {...props}/> : <DataCheckView {...props}/>;
        })()}
        {view === "Billing" && <BudgetPanel scope={scope} live={live} source={evidenceButton}/>}
        {view === "Billing" && <section className="card panel"><SectionHeading icon={ReceiptText} title="September 2026 draft invoices"/><p>{visibleInvoices.every(row => row[2] !== null) ? money.format(visibleInvoices.reduce((sum, row) => sum + (row[2] ?? 0), 0)) : "Total unavailable"} across {visibleInvoices.length} {visibleInvoices.length === 1 ? "draft" : "drafts"} · Jira INV register</p>
          {visibleInvoices.filter(([id]) => invoiceConflicts[id]?.length).map(([id]) => <section key={id} className="answer invoiceConflict"><h3>{id} · Review required</h3><ul>{invoiceConflicts[id]?.map(item => <li key={item}>{item}</li>)}</ul>{evidenceButton(id)}</section>)}
          {scope === "NA" && live && <div className="answer"><h3>Northwind worklog reconciliation</h3><p>{live.northwindBilling ? billingSummary(live.northwindBilling) : "Reconciliation unavailable. Check the source worklogs and billing rules."}</p>{live.northwindBilling && <div className="pills">{live.northwindBilling.ids.map(evidenceButton)}</div>}</div>}
          <div className="pills">{guide ? <button onClick={() => setSelected(BILLING_GUIDE.id)}><BookOpen size={15} aria-hidden="true"/>Confluence billing procedure</button> : <small>Confluence billing guide unavailable for this refresh.</small>}</div>
          <div className="tableWrap"><table><thead><tr><th>Invoice</th><th>Client</th><th>Amount</th><th>Approval state</th></tr></thead><tbody>{visibleInvoices.map(([key,client,amount,approval]) => <tr key={key}><td><div className="pills">{evidenceButton(key)}</div></td><td>{jiraProjects[client] ?? (client || "Unavailable")}</td><td>{amount === null ? "Unavailable" : money.format(amount)}</td><td><StatusMark value={approval}/></td></tr>)}</tbody></table></div>
        </section>}
        {view === "Sources" && <section className="card panel sourcesView">
          <div className="sectionTitle"><SectionHeading icon={LibraryBig} title="Sources"/></div>
          <p>Every page and issue Steerdesk reads for {scope === "all" ? "the portfolio" : name}. Each one opens here, so nothing needs a Jira or Confluence login.</p>
          <div className="sourceStatus">
            <span><BookOpen size={14} aria-hidden="true"/>Confluence · {docsAt ? (live ? "read from Confluence at " : "saved snapshot from ") + docsAt.slice(0, 16).replace("T", " ") + " UTC" : "unavailable for this refresh"}</span>
            <span><Link2 size={14} aria-hidden="true"/>Jira · {live ? "read from Jira at " + live.at.slice(0, 16).replace("T", " ") + " UTC" : "saved snapshot from " + jiraSnapshot.slice(0, 16).replace("T", " ") + " UTC"}</span>
          </div>
          <div className="sourcesLayout">
            <nav className="sourceList" aria-label="Sources">
              <div className="sourceTabs" role="tablist">
                <button role="tab" aria-selected={sourceTab === "confluence"} className={sourceTab === "confluence" ? "selected" : ""} onClick={() => setSourceTab("confluence")}><BookOpen size={14} aria-hidden="true"/>Confluence <small>{scopedDocs.length}</small></button>
                <button role="tab" aria-selected={sourceTab === "jira"} className={sourceTab === "jira" ? "selected" : ""} onClick={() => setSourceTab("jira")}><Link2 size={14} aria-hidden="true"/>Jira <small>{scopedIssues.length}</small></button>
              </div>
              {sourceTab === "confluence"
                ? (scopedDocs.length ? docGroups.map(group => <details key={group.key} className="sourceGroup" open={group.open}>
                    <summary>{group.label}<small>{group.items.length}</small></summary>
                    <ul>{group.items.map(doc => <li key={doc.id}><button className={activeSource === docId(doc.id) ? "selected" : ""} aria-current={activeSource === docId(doc.id) ? "true" : undefined} onClick={() => showSource(docId(doc.id))}>
                      <BookOpen size={15} aria-hidden="true"/><span><strong>{doc.title}</strong><small>{doc.kind === "client" ? "Client page" : doc.kind === "procedure" ? "Procedure" : doc.kind === "home" ? "Space overview" : "Decision record"}</small></span></button></li>)}</ul>
                  </details>) : <p>No Confluence pages are available for this {live ? "refresh" : "scope"}.</p>)
                : issueGroups.map(group => <details key={group.key} className="sourceGroup" open={group.open}>
                    <summary>{group.label}<small>{group.items.length}</small></summary>
                    <ul>{group.items.map(id => <li key={id}><button className={activeSource === id ? "selected" : ""} aria-current={activeSource === id ? "true" : undefined} onClick={() => showSource(id)}>
                      <Link2 size={15} aria-hidden="true"/><span><strong>{id}</strong><small>{sourceTitle(id)}</small></span></button></li>)}</ul>
                  </details>)}
            </nav>
            <article className="sourceReader" aria-label="Selected source">
              {activeSource ? <><h3>{sourceTitle(activeSource)}</h3>{sourceContent(activeSource)}</> : <p>Select a page or an issue.</p>}
            </article>
          </div>
        </section>}
        {view === "Time check" && <TimeCheckView/>}
      </div>
    </main>
    {selected && <dialog open className="sourceDialog" aria-label="Source evidence" onKeyDown={event => { if (event.key === "Escape") setSelected(""); }}><div className="sectionTitle"><SectionHeading icon={selected.startsWith("CONF-") ? BookOpen : Link2} title={sourceTitle(selected)}/><button className="secondary" autoFocus aria-label="Close" onClick={() => setSelected("")}><X size={17} aria-hidden="true"/></button></div>{sourceContent(selected)}</dialog>}
  </div>;
}
