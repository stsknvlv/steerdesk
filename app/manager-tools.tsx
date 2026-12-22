"use client";

// Manager tools: weekly status drafts, call briefs, follow-up drafts, the data check and the budget panel.
// Each tool reads the same snapshot as the rest of the app and only prepares text: nothing is sent or written.
import { ArrowDownToLine, ArrowRight, ArrowUpRight, CalendarPlus, ChevronDown, CircleAlert, CircleCheck, ClipboardCheck, Copy, History, Link2, Mail, MessageSquareText, PhoneCall, ScanSearch, Sunrise, TriangleAlert, Wallet, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { jiraProjects } from "../lib/jira-snapshot";
import { includeManagerDecisions, type ManagerDecision } from "../lib/manager-signals";
import type { LiveSnapshot } from "../lib/live-snapshot";
import { clientFacts } from "../lib/client-facts";
import { portfolioWeekly, weeklyMarkdown, weeklyStatus, type Line, type Rag } from "../lib/weekly-status";
import { makeBaseline, diffBaseline, type Baseline } from "../lib/changes";
import { briefMarkdown, callBrief } from "../lib/call-brief";
import { briefDraft, googleCalendarUrl, outlookCalendarUrl } from "../lib/calendar-links";
import { followUps, gmailUrl, mailtoUrl, outlookMailUrl, type FollowUp, type MailDraft } from "../lib/follow-ups";
import type { ChatAction } from "../lib/assistant";
import { dataCheck, raidMarkdown, raidProposal } from "../lib/data-check";
import { budgetMarkdown, portfolioBudget, PERIOD, type Tone } from "../lib/budget";
import { portfolioInvoiceConflicts, portfolioInvoices } from "../lib/portfolio-logic";
import { morningBriefing, type BriefingAction, type BriefingClient } from "../lib/briefing";
import LiveUpdates, { type AlertRule } from "./live-updates";

export type ToolProps = { scope: string; live?: LiveSnapshot; setScope: (value: string) => void; source: (id: string) => ReactNode; notes?: ManagerDecision[] };

const BASELINE_KEY = "steerdesk-review-baseline-v1";
const usd = (value: number | null) => value === null ? "Unavailable" : "$" + Math.round(value).toLocaleString("en-US");
const time = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Heading({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return <h2 className="iconHeading"><span><Icon size={17} aria-hidden="true"/></span>{title}</h2>;
}

// The badge says what the rating means; the colour carries the red, amber or green rating.
const ragLabels: Record<string, string> = { Red: "Needs action", Amber: "Watch", Green: "On track" };
export function RagBadge({ rag }: { rag: Rag | string }) {
  return <span className={"ragBadge " + rag.toLowerCase()} title={rag + " rating"}>{ragLabels[rag] ?? rag}</span>;
}
// Headlines start with the same words as the badge, so drop them where the badge sits next to the text.
const withoutLabel = (headline: string) => headline.replace(/^(Needs action|Watch|On track):\s*/, "").replace(/^./, letter => letter.toUpperCase());

function useCopy() {
  const [message, setMessage] = useState("");
  async function copy(text: string, label: string, done?: string) {
    try { await navigator.clipboard.writeText(text); setMessage(done ?? label + " copied."); return; }
    catch { /* fall back to a hidden text area below */ }
    const area = document.createElement("textarea");
    area.value = text; area.setAttribute("readonly", ""); area.style.position = "fixed"; area.style.opacity = "0";
    document.body.appendChild(area); area.select();
    const ok = document.execCommand("copy");
    area.remove();
    setMessage(ok ? done ?? label + " copied." : "Could not copy. Select the text and press Ctrl+C.");
  }
  return { message, copy };
}
// Email choices: web Gmail and Outlook open a filled draft in the browser; the last one uses the mail program set up on the computer.
function EmailMenu({ draft, label }: { draft: MailDraft; label: string }) {
  const [open, setOpen] = useState(false);
  return <div className="scheduleCall"><button className="secondary" aria-expanded={open} onClick={() => setOpen(!open)}><Mail size={14} aria-hidden="true"/>{label}<ChevronDown size={13} aria-hidden="true"/></button>
    {open && <div className="scheduleMenu" role="menu"><p>Opens a filled draft. Nothing is sent until you press Send.</p>
      <a role="menuitem" href={gmailUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}><ArrowUpRight size={14} aria-hidden="true"/>Gmail</a>
      <a role="menuitem" href={outlookMailUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}><ArrowUpRight size={14} aria-hidden="true"/>Outlook</a>
      <a role="menuitem" href={mailtoUrl(draft)} onClick={() => setOpen(false)}><Mail size={14} aria-hidden="true"/>Mail app on this computer</a></div>}</div>;
}
// Buttons for the drafts Claude prepares in the AI Assistant chat.
export function AssistantActions({ actions, open }: { actions: ChatAction[]; open: (view: string, project?: string) => void }) {
  const { message, copy } = useCopy();
  return <div className="assistantActions">{actions.map((action, index) => <div key={index} className="assistantAction">
    <strong>{action.label}</strong>
    {(action.type === "email" || action.type === "jira_comment" || action.type === "call") && <div className="followUpBody">{action.type === "email" ? (action.email ? "To: " + action.email + "\n" : "") + "Subject: " + action.subject + "\n\n" : action.type === "call" ? action.subject + "\n\n" : ""}{action.body}</div>}
    <div className="actions toolActions">
      {action.type === "email" && <><EmailMenu draft={action} label="Email draft"/><button className="secondary" onClick={() => copy(action.subject + "\n\n" + action.body, "Message")}><Copy size={14} aria-hidden="true"/>Copy</button></>}
      {action.type === "jira_comment" && action.issue && <button className="secondary" onClick={async () => { await copy(action.body, "Comment", "Comment copied. Paste it into the Jira comment with Ctrl+V."); window.open("https://stsknvlv.atlassian.net/browse/" + action.issue, "_blank", "noopener"); }}><ArrowUpRight size={14} aria-hidden="true"/>Comment in {action.issue}</button>}
      {action.type === "call" && <CallMenu title={action.subject} details={action.body}/>}
      {action.type === "open" && <button className="primary" onClick={() => open(action.view, action.project || undefined)}><ArrowRight size={14} aria-hidden="true"/>Open {action.view}</button>}
    </div>
  </div>)}{message && <small role="status">{message}</small>}</div>;
}
function CallMenu({ title, details }: { title: string; details: string }) {
  const [menu, setMenu] = useState(false);
  const draft = briefDraft(title, details);
  return <div className="scheduleCall"><button className="secondary" aria-expanded={menu} onClick={() => setMenu(!menu)}><CalendarPlus size={14} aria-hidden="true"/>Schedule call<ChevronDown size={13} aria-hidden="true"/></button>
    {menu && <div className="scheduleMenu" role="menu"><p>Opens a draft in your calendar: next working day, 10:00, 30 minutes.</p>
      <a role="menuitem" href={googleCalendarUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setMenu(false)}><ArrowUpRight size={14} aria-hidden="true"/>Google Calendar</a>
      <a role="menuitem" href={outlookCalendarUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setMenu(false)}><ArrowUpRight size={14} aria-hidden="true"/>Outlook</a></div>}</div>;
}
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function TextActions({ text, name, label }: { text: string; name: string; label: string }) {
  const { message, copy } = useCopy();
  return <div className="actions toolActions">
    <button className="secondary" onClick={() => copy(text, label)}><Copy size={15} aria-hidden="true"/>Copy Markdown</button>
    <button className="secondary" onClick={() => download(name, text)}><ArrowDownToLine size={15} aria-hidden="true"/>Download</button>
    {message && <small role="status">{message}</small>}
  </div>;
}

function Lines({ lines, empty, source }: { lines: Line[]; empty: string; source: ToolProps["source"] }) {
  if (!lines.length) return <p className="toolEmpty">{empty}</p>;
  return <ul className="toolLines">{lines.map((line, index) => <li key={index}><span>{line.text}</span>{line.ids.length > 0 && <span className="pills">{[...new Set(line.ids)].map(id => <span key={id}>{source(id)}</span>)}</span>}</li>)}</ul>;
}

// The saved "last review" state, shared by Weekly status and the Overview.
export function useBaseline(live?: LiveSnapshot) {
  const [baseline, setBaseline] = useState<Baseline>();
  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(BASELINE_KEY) ?? "null"); if (saved?.issues) setBaseline(saved); } catch { /* Storage is optional. */ }
  }, []);
  function markReviewed() {
    const next = makeBaseline(live, new Date().toISOString());
    setBaseline(next);
    try { localStorage.setItem(BASELINE_KEY, JSON.stringify(next)); } catch { /* Kept for this page only. */ }
  }
  return { baseline, markReviewed };
}

function ChangesPanel({ scope, live, source }: Omit<ToolProps, "setScope">) {
  const { baseline, markReviewed } = useBaseline(live);
  const changes = baseline ? diffBaseline(baseline, live, scope) : [];
  return <section className="card panel"><div className="sectionTitle"><Heading icon={History} title="Changes since your last review"/>
    <button className="secondary" onClick={markReviewed}><CircleCheck size={15} aria-hidden="true"/>Mark current state as reviewed</button></div>
    {!baseline ? <p>No review is saved in this browser yet. Mark the current state as reviewed; after the next Jira refresh or visit, this panel lists every status, due date, invoice, signal and decision that changed.</p>
      : <><p>Last review {time(baseline.savedAt)}, compared with {live ? "the Jira data refreshed at " + live.at.slice(0, 16).replace("T", " ") + " UTC" : "the saved snapshot"}. {changes.length ? changes.length + (changes.length === 1 ? " change." : " changes.") : "Nothing has changed since then."}</p>
        {changes.length > 0 && <div className="tableWrap"><table><thead><tr><th>Client</th><th>Item</th><th>Change</th></tr></thead><tbody>
          {changes.map((change, index) => <tr key={index}><td>{jiraProjects[change.project] ?? change.project}</td><td>{/^[A-Z]+-\d+$/.test(change.id) ? source(change.id) : change.id}</td><td>{change.text}</td></tr>)}
        </tbody></table></div>}</>}
  </section>;
}

export function WeeklyStatusView({ scope, live, setScope, source, notes = [] }: ToolProps) {
  const { baseline } = useBaseline(live);
  const all = portfolioWeekly(live, baseline);
  const pageUrl = (key: string) => clientFacts(key, live).page?.url;
  if (scope === "all") {
    const text = all.map(item => includeManagerDecisions(weeklyMarkdown(item, pageUrl(item.key)), notes.filter(note => note.signal.project === item.key))).join("\n\n---\n\n");
    return <>
      <section className="card panel"><div className="sectionTitle"><Heading icon={ClipboardCheck} title="Weekly status drafts"/></div>
        <p>A draft for each client from Jira and the Confluence client pages: a rating with its reasons, late and upcoming work with owners, open decisions, risks, billing and next steps. Review before sending.</p>
        <TextActions text={text} name="weekly-status-all-clients.md" label="All six drafts"/>
        <div className="tableWrap"><table><thead><tr><th>Client</th><th>Status</th><th>Why</th><th>Late</th><th>Decisions</th><th></th></tr></thead><tbody>
          {all.map(item => <tr key={item.key}><td><strong>{item.name}</strong><small>{item.manager}</small></td><td><RagBadge rag={item.rag}/></td><td>{withoutLabel(item.headline)}</td><td>{item.overdue.length}</td><td>{item.decisions.length}</td>
            <td><button className="secondary" onClick={() => setScope(item.key)}><ArrowRight size={15} aria-hidden="true"/>Open draft</button></td></tr>)}
        </tbody></table></div>
        <p className="toolNote">Red: a blocked item or an invoice with conflicting fields, two late items, or a late item together with a high risk. Amber: any other signal, a pending decision or a billing warning. Green: none recorded.</p>
      </section>
      <ChangesPanel scope={scope} live={live} source={source}/>
    </>;
  }
  const item = weeklyStatus(scope, live, baseline);
  const text = includeManagerDecisions(weeklyMarkdown(item, pageUrl(scope)), notes);
  return <>
    <section className="card panel weeklyDraft"><div className="sectionTitle"><Heading icon={ClipboardCheck} title={"Weekly status · week of " + item.week}/><RagBadge rag={item.rag}/></div>
      <p className="weeklyHeadline">{item.headline}</p>
      <p>Delivery manager: {item.manager} · {item.done} of {item.total} issues done.</p>
      <TextActions text={text} name={"weekly-status-" + scope.toLowerCase() + ".md"} label="Weekly status"/>
      <div className="weeklyGrid">
        <div><h3>Late</h3><Lines lines={item.overdue} empty="Nothing overdue." source={source}/></div>
        <div><h3>Due in the next two weeks</h3><Lines lines={item.upcoming} empty="No due dates in the next two weeks." source={source}/></div>
        <div><h3>In progress</h3><Lines lines={item.inProgress} empty="Nothing in progress." source={source}/></div>
        <div><h3>Decisions needed</h3><Lines lines={item.decisions} empty="No open decisions in the decision log." source={source}/></div>
        <div><h3>Risks and issues</h3><Lines lines={item.risks} empty="No open risks or issues." source={source}/></div>
        <div><h3>Billing</h3><Lines lines={item.billing} empty="No draft invoices." source={source}/></div>
      </div>
      {notes.length > 0 && <><h3 className="subHeading">Your notes</h3><Lines lines={notes.map(note => ({ text: note.signal.id + ": " + note.text, ids: [note.signal.id] }))} empty="" source={source}/></>}
      <h3 className="subHeading">Next steps</h3><Lines lines={item.next} empty="No actions recorded." source={source}/>
    </section>
    <ChangesPanel scope={scope} live={live} source={source}/>
  </>;
}

function ClientPicker({ live, setScope, action }: { live?: LiveSnapshot; setScope: (value: string) => void; action: string }) {
  return <div className="clientPicker">{portfolioWeekly(live).map(item => <button key={item.key} className="projectTile" onClick={() => setScope(item.key)}>
    <span className="projectTileTop"><span className="projectMonogram">{item.key}</span><RagBadge rag={item.rag}/></span>
    <strong>{item.name}</strong><span className="projectReason">{withoutLabel(item.headline)}</span><span className="textButton"><ArrowRight size={14} aria-hidden="true"/>{action}</span>
  </button>)}</div>;
}

export function CallPrepView({ scope, live, setScope, source }: ToolProps) {
  const [open, setOpen] = useState(false);
  if (scope === "all") return <section className="card panel"><Heading icon={PhoneCall} title="Call prep"/>
    <p>Choose a client. The brief lists the people, a 30-minute agenda built from the open items, the questions to ask and the actions still open from earlier meetings.</p>
    <ClientPicker live={live} setScope={setScope} action="Prepare the call"/></section>;
  const brief = callBrief(scope, live);
  const text = briefMarkdown(brief);
  const draft = briefDraft(brief.name + " · client call", text.replace(/\*\*/g, ""));
  return <section className="card panel"><div className="sectionTitle"><Heading icon={PhoneCall} title={"Call brief · " + brief.name}/><RagBadge rag={brief.rag}/></div>
    <p className="weeklyHeadline">{brief.headline}</p>
    <div className="actions toolActions">
      <div className="scheduleCall"><button className="primary" aria-expanded={open} onClick={() => setOpen(!open)}><CalendarPlus size={15} aria-hidden="true"/>Schedule with this agenda<ChevronDown size={14} aria-hidden="true"/></button>
        {open && <div className="scheduleMenu" role="menu"><p>Opens a draft in your calendar with the brief as its description: next working day, 10:00, 30 minutes.</p>
          <a role="menuitem" href={googleCalendarUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}><ArrowUpRight size={14} aria-hidden="true"/>Google Calendar</a>
          <a role="menuitem" href={outlookCalendarUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}><ArrowUpRight size={14} aria-hidden="true"/>Outlook</a></div>}</div>
    </div>
    <TextActions text={text} name={"call-brief-" + scope.toLowerCase() + ".md"} label="Call brief"/>
    <div className="weeklyGrid">
      <div><h3>People</h3>{brief.people.length ? <ul className="toolLines">{brief.people.map(person => <li key={person}>{person}</li>)}</ul> : <p className="toolEmpty">No contacts on the client page.</p>}</div>
      <div><h3>Agenda · 30 minutes</h3><ol className="agenda">{brief.agenda.map((item, index) => <li key={index}><span className="minutes">{item.minutes} min</span><span>{item.topic}</span></li>)}</ol></div>
      <div><h3>Questions to ask</h3><Lines lines={brief.questions} empty="No open questions recorded." source={source}/></div>
      <div><h3>Open actions from earlier meetings</h3><Lines lines={brief.openActions} empty="No open actions in the decision records." source={source}/></div>
    </div>
    <h3 className="subHeading">Keep an eye on</h3><Lines lines={brief.watch} empty="Nothing else is due soon." source={source}/>
  </section>;
}

const kinds: FollowUp["kind"][] = ["Overdue", "Blocked", "Billing", "Decision", "Release", "Dependency"];
function FollowUpCard({ draft, source }: { draft: FollowUp; source: ToolProps["source"] }) {
  const { message, copy } = useCopy();
  const jiraId = draft.ids.find(id => /^[A-Z]+-\d+$/.test(id));
  return <article className="followUp">
    <div className="followUpTop"><span className="docTag open">{draft.kind}</span><strong>{draft.subject}</strong></div>
    <p className="followUpTo">To: {draft.to}{draft.email ? " · " + draft.email : ""}</p>
    <div className="followUpBody">{draft.body}</div>
    <div className="actions toolActions">
      <button className="secondary" onClick={() => copy(draft.subject + "\n\n" + draft.body, "Message")}><Copy size={14} aria-hidden="true"/>Copy</button>
      <EmailMenu draft={draft} label="Email draft"/>
      {jiraId && <button className="secondary" title="Copies the message and opens the issue. Paste it into a comment." onClick={async () => { await copy(draft.body, "Message", "Message copied. Paste it into the Jira comment with Ctrl+V."); window.open("https://stsknvlv.atlassian.net/browse/" + jiraId, "_blank", "noopener"); }}><ArrowUpRight size={14} aria-hidden="true"/>Comment in Jira</button>}
      {message && <small role="status">{message}</small>}
    </div>
    <div className="pills">{[...new Set(draft.ids)].map(id => <span key={id}>{source(id)}</span>)}</div>
  </article>;
}
export function FollowUpsView({ scope, live, source }: ToolProps) {
  const [kind, setKind] = useState<string>("All");
  const drafts = followUps(scope, live);
  const shown = drafts.filter(draft => kind === "All" || draft.kind === kind);
  const present = kinds.filter(item => drafts.some(draft => draft.kind === item));
  return <section className="card panel"><Heading icon={MessageSquareText} title="Follow-ups"/>
    <p>A ready message for each late item, invoice in review and pending decision, addressed to the owner recorded in Jira or on the client page. Steerdesk does not send anything: copy the text, open an email draft or comment in Jira.</p>
    <div className="chipRow" role="group" aria-label="Filter follow-ups">{["All", ...present].map(item => <button key={item} className={item === kind ? "selected" : ""} aria-pressed={item === kind} onClick={() => setKind(item)}>
      {item} <span>{item === "All" ? drafts.length : drafts.filter(draft => draft.kind === item).length}</span></button>)}</div>
    {shown.length ? <div className="followUpGrid">{shown.map(draft => <FollowUpCard key={draft.key} draft={draft} source={source}/>)}</div> : <p className="toolEmpty">No follow-ups are needed in this scope.</p>}
  </section>;
}

export function DataCheckView({ scope, live, source }: ToolProps) {
  const findings = dataCheck(scope, live);
  const fixes = findings.filter(item => item.severity === "Fix").length;
  const projects = Object.keys(jiraProjects).filter(key => scope === "all" || key === scope);
  const raid = projects.map(key => ({ key, rows: raidProposal(key, live), text: raidMarkdown(key, live) })).filter(item => item.rows.length);
  const { message, copy } = useCopy();
  return <>
    <section className="card panel"><Heading icon={ScanSearch} title="Data check"/>
      <p>Gaps that make a status report unreliable: open issues without a date, owner or acceptance criteria, statuses that have not moved for a month, the client pages and Jira disagreeing, and drafts still unsent after their payment date.</p>
      <div className="moneyTiles"><div><small>To fix</small><strong>{fixes}</strong></div><div><small>To check</small><strong>{findings.length - fixes}</strong></div><div><small>RAID updates proposed</small><strong>{raid.reduce((sum, item) => sum + item.rows.length, 0)}</strong></div></div>
      {findings.length ? <div className="tableWrap"><table><thead><tr><th>Client</th><th>Where</th><th>Item</th><th>Finding</th><th>Fix</th></tr></thead><tbody>
        {findings.map((item, index) => <tr key={index}><td>{item.project}</td><td><span className={"docTag " + (item.severity === "Fix" ? "problem" : "open")}>{item.severity}</span><small>{item.area}</small></td><td>{source(item.id)}</td><td>{item.text}</td><td>{item.fix}</td></tr>)}
      </tbody></table></div> : <p className="toolEmpty">No gaps found in this scope.</p>}
    </section>
    <section className="card panel"><Heading icon={ClipboardCheck} title="Proposed RAID updates"/>
      <p>Rows that bring the RAID table on each client page in line with Jira. Copy a table and paste it into the Confluence page; Steerdesk does not edit Confluence.</p>
      {raid.length ? raid.map(item => <div className="raidBlock" key={item.key}><div className="sectionTitle"><h3>{jiraProjects[item.key]}</h3>
        <button className="secondary" onClick={() => copy(item.text, jiraProjects[item.key] + " RAID rows")}><Copy size={14} aria-hidden="true"/>Copy table</button></div>
        <div className="tableWrap"><table><thead><tr><th>Change</th><th>Type</th><th>Description</th><th>Owner</th><th>Status</th></tr></thead><tbody>
          {item.rows.map((row, index) => <tr key={index}><td><span className={"docTag " + (row.action === "Add" ? "problem" : "open")}>{row.action}</span></td><td>{row.type}</td><td>{row.description} <span className="pills">{row.ids.map(id => <span key={id}>{source(id)}</span>)}</span></td><td>{row.owner}</td><td>{row.status}</td></tr>)}
        </tbody></table></div></div>) : <p className="toolEmpty">The RAID tables already cover every problem Jira shows in this scope.</p>}
      {message && <small role="status">{message}</small>}
    </section>
  </>;
}

const toneIcon: Record<Tone, LucideIcon> = { warning: TriangleAlert, attention: CircleAlert, ok: CircleCheck };
type MoneyGroup = "drafted" | "blocked" | "waiting" | "accepted";
const groupTitles: Record<MoneyGroup, string> = { drafted: "All drafts for the period", blocked: "Blocked by open questions", waiting: "Ready, waiting for Finance", accepted: "Accepted, not invoiced" };
export function BudgetPanel({ scope, live, source }: Omit<ToolProps, "setScope">) {
  const budget = portfolioBudget(scope, live);
  // A tile works as a filter: pressing it lists its drafts with their reasons and keeps only the matching clients below.
  const [group, setGroup] = useState<MoneyGroup | null>(null);
  const toggle = (next: MoneyGroup) => setGroup(current => current === next ? null : next);
  const rows = portfolioInvoices(live).filter(row => scope === "all" || row[1] === scope);
  const ids = group === "blocked" ? budget.blocked.ids : group === "waiting" ? budget.waiting.ids : group === "drafted" ? rows.map(row => row[0]) : [];
  const listed = rows.filter(row => ids.includes(row[0]));
  const allFlags = budget.clients.flatMap(client => client.flags);
  const conflicts = portfolioInvoiceConflicts(live);
  // Why a draft is held: field conflicts in the register, then the client's warnings and the notes that cite the draft.
  const reasonsFor = (id: string, client: string) => [...(conflicts[id] ?? []),
    ...(budget.clients.find(item => item.key === client)?.flags ?? []).filter(flag => flag.tone === "warning" || (flag.tone !== "ok" && flag.ids.includes(id))).map(flag => flag.text)];
  const acceptedFlags = allFlags.filter(flag => /accepted on .* not invoiced/i.test(flag.text));
  const clientKeys = group === null ? null : group === "accepted" ? ["BL"] : listed.map(row => row[1]);
  const clients = clientKeys ? budget.clients.filter(client => clientKeys.includes(client.key)) : budget.clients;
  const tile = (key: MoneyGroup, className: string, body: ReactNode) => <button className={className + (group === key ? " active" : "")} aria-pressed={group === key} onClick={() => toggle(key)}>{body}</button>;
  return <section className="card panel"><div className="sectionTitle"><Heading icon={Wallet} title="Budget and cash"/></div>
    <p>Contract limits, how much of each the {PERIOD.label} period used, what the same pace means next, and money earned but not invoiced. As of {budget.asOf}. Projections repeat the recorded pace; they are not a forecast of new work.</p>
    <div className="moneyTiles">
      {tile("drafted", "", <><small>Drafted for the period</small><strong>{usd(budget.drafted)}</strong><span>{rows.length} drafts</span></>)}
      {tile("blocked", "warn", <><small>Blocked by open questions</small><strong>{usd(budget.blocked.total)}</strong><span>{budget.blocked.ids.join(", ") || "None"}</span></>)}
      {tile("waiting", "", <><small>Ready, waiting for Finance</small><strong>{usd(budget.waiting.total)}</strong><span>{budget.waiting.ids.length} drafts</span></>)}
      {budget.acceptedNotInvoiced > 0 && tile("accepted", "warn", <><small>Accepted, not invoiced</small><strong>{usd(budget.acceptedNotInvoiced)}</strong><span>Bluebird M2</span></>)}
    </div>
    {group && <div className="moneyDetail">
      <div className="sectionTitle"><h3>{groupTitles[group]}</h3><button className="secondary" onClick={() => setGroup(null)}>Show all</button></div>
      {group === "accepted"
        ? <ul className="flagList">{acceptedFlags.map((flag, index) => <li key={index} className={flag.tone}><TriangleAlert size={14} aria-hidden="true"/><span>{flag.text} <span className="pills">{flag.ids.map(id => <span key={id}>{source(id)}</span>)}</span></span></li>)}</ul>
        : <ul className="moneyRows">{listed.map(([id, client, amount, approval]) => { const reasons = reasonsFor(id, client); return <li key={id}>
          <div className="moneyRowHead"><span className="pills">{source(id)}</span><strong>{jiraProjects[client] ?? client}</strong><span className="moneyAmount">{amount === null ? "—" : usd(amount)}</span><small>{approval}</small></div>
          {group !== "waiting" && reasons.length > 0 && <ul className="moneyReasons">{reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>}
        </li>; })}</ul>}
    </div>}
    {budget.late.ids.length > 0 && <p className="toolNote">{budget.late.ids.length} {budget.late.ids.length === 1 ? "draft" : "drafts"} ({usd(budget.late.total)}) are still unsent after their planned payment date: {budget.late.ids.join(", ")}.</p>}
    <TextActions text={budgetMarkdown(scope, live)} name={"budget-" + scope.toLowerCase() + ".md"} label="Budget summary"/>
    {group && <p className="toolNote">Clients below: {clients.map(client => client.name).join(", ")}.</p>}
    <div className="budgetGrid">{clients.map(client => <article className="budgetCard" key={client.key}>
      <div className="sectionTitle"><h3>{client.name}</h3>{client.change !== null && <span className={"changeTag" + (Math.abs(client.change) > 0.4 ? " big" : "")}>{client.change >= 0 ? "+" : "−"}{Math.round(Math.abs(client.change) * 100)}%</span>}</div>
      <small>{client.model} · drafted {usd(client.drafted)}</small>
      {client.usage && <div className="usage"><div className="usageLabel"><span>{client.usage.label}</span><span>{Math.round(client.usage.used * 10) / 10} of {client.usage.limit} h{client.usage.note ? " · " + client.usage.note : ""}</span></div>
        <div className="usageBar" aria-hidden="true"><span className={client.usage.used > client.usage.limit ? "over" : client.usage.used / client.usage.limit >= 0.85 ? "near" : ""} style={{ width: Math.min(100, 100 * client.usage.used / client.usage.limit) + "%" }}/></div></div>}
      <ul className="flagList">{client.flags.map((flag, index) => { const Icon = toneIcon[flag.tone]; return <li key={index} className={flag.tone}><Icon size={14} aria-hidden="true"/><span>{flag.text} <span className="pills">{flag.ids.map(id => <span key={id}>{source(id)}</span>)}</span></span></li>; })}</ul>
      <p className="projection"><strong>Same pace next period.</strong> {client.projection}</p>
    </article>)}</div>
  </section>;
}

type DoneMarks = { done: string[]; toggle: (key: string) => void };
function BriefingRow({ action, source, marks }: { action: BriefingAction; source: ToolProps["source"]; marks: DoneMarks }) {
  const { message, copy } = useCopy();
  const isDone = marks.done.includes(action.draft.key);
  return <li className={isDone ? "done" : ""}>
    <input type="checkbox" className="doneBox" checked={isDone} onChange={() => marks.toggle(action.draft.key)} aria-label={"Mark as done: " + action.title}/>
    <div className="briefingText"><strong>{action.title}</strong><span>{action.why}</span></div>
    <div className="briefingButtons">
      <span className="pills">{source(action.source)}</span>
      <button className="secondary" onClick={() => copy(action.draft.subject + "\n\n" + action.draft.body, "Message")}><Copy size={14} aria-hidden="true"/>Copy</button>
      <EmailMenu draft={action.draft} label="Email"/>
      {message && <small role="status">{message}</small>}
    </div>
  </li>;
}

type BriefingOpen = (section: "Billing" | "Call prep" | "Follow-ups" | "Weekly status", project?: string) => void;
// One client with all of its problems. A call is about the whole client, so its buttons sit next to the name.
function BriefingGroup({ client, live, open, source, marks }: { client: BriefingClient; live?: LiveSnapshot; open: BriefingOpen; source: ToolProps["source"]; marks: DoneMarks }) {
  const [menu, setMenu] = useState(false);
  const brief = callBrief(client.project, live);
  const draft = briefDraft(brief.name + " · client call", briefMarkdown(brief).replace(/\*\*/g, ""));
  return <div className={"briefingClient" + (client.urgent ? " urgent" : "")}>
    <div className="briefingName"><h3>{client.name}</h3><em>{client.urgent ? "Needs action now" : "Keep an eye on"}</em>
      <div className="briefingButtons">
        <button className="secondary" onClick={() => open("Call prep", client.project)}><PhoneCall size={14} aria-hidden="true"/>Call brief</button>
        <div className="scheduleCall"><button className="secondary" aria-expanded={menu} onClick={() => setMenu(!menu)}><CalendarPlus size={14} aria-hidden="true"/>Schedule call<ChevronDown size={13} aria-hidden="true"/></button>
          {menu && <div className="scheduleMenu" role="menu"><p>Opens a draft in your calendar with the call brief: next working day, 10:00, 30 minutes.</p>
            <a role="menuitem" href={googleCalendarUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setMenu(false)}><ArrowUpRight size={14} aria-hidden="true"/>Google Calendar</a>
            <a role="menuitem" href={outlookCalendarUrl(draft)} target="_blank" rel="noreferrer" onClick={() => setMenu(false)}><ArrowUpRight size={14} aria-hidden="true"/>Outlook</a></div>}</div>
      </div>
    </div>
    <ul className="briefingActions">{client.actions.map(action => <BriefingRow key={action.draft.key} action={action} source={source} marks={marks}/>)}</ul>
  </div>;
}

// The first thing on the Overview: money that is stuck, then every problem with the way to act on it.
// Choose where urgent news reaches the manager when they are away from the desk. Preview only: nothing is sent.
export function LiveUpdatesCard({ live }: { live?: LiveSnapshot }) {
  const b = morningBriefing(live);
  const overdue = b.actions.find(action => action.draft.kind === "Overdue");
  const rules: AlertRule[] = [
    { id: "blocked", label: "an invoice is blocked", message: usd(b.blocked) + " is blocked (" + (b.blockedIds.join(", ") || "none") + "). Open Billing to see what each one is waiting for." },
    { id: "earned", label: "accepted work cannot be invoiced", message: usd(b.notInvoiced) + " of accepted work has no invoice yet. Ask the client for the PO number." },
    ...(overdue ? [{ id: "late", label: "work becomes overdue", message: overdue.title + ": " + overdue.why }] : []),
    { id: "decisions", label: "a client decision is waiting", message: b.decisions + " client decisions are waiting for an answer. Drafts are ready in Follow-ups." },
  ];
  return <LiveUpdates product="Steerdesk" rules={rules} intro="Get a short message when money is blocked or work slips, even when you are away from your desk. Pick where it should arrive and what counts as urgent."/>;
}

export function MorningBriefing({ live, source, open }: { live?: LiveSnapshot; source: ToolProps["source"]; open: BriefingOpen }) {
  const briefing = morningBriefing(live);
  // Ticks are kept in this browser, per snapshot date, so a new day starts with a clean list.
  const storeKey = "steerdesk-done-" + briefing.asOf;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    try { setDone(JSON.parse(localStorage.getItem(storeKey) ?? "[]")); } catch { setDone([]); }
  }, [storeKey]);
  const save = (next: string[]) => { setDone(next); try { localStorage.setItem(storeKey, JSON.stringify(next)); } catch { /* Storage is optional. */ } };
  const marks: DoneMarks = { done, toggle: key => save(done.includes(key) ? done.filter(item => item !== key) : [...done, key]) };
  const total = briefing.actions.length;
  const finished = briefing.actions.filter(action => done.includes(action.draft.key)).length;
  return <section className="card panel briefing"><div className="sectionTitle"><Heading icon={Sunrise} title="What to do today"/><small>As of {briefing.asOf}</small></div>
    <div className="moneyTiles">
      <button className="warn" onClick={() => open("Billing")}><small>Money blocked</small><strong>{usd(briefing.blocked)}</strong><span>{briefing.blockedIds.join(", ") || "None"}</span></button>
      <button className={briefing.notInvoiced ? "warn" : ""} onClick={() => open("Billing")}><small>Accepted, not invoiced</small><strong>{usd(briefing.notInvoiced)}</strong><span>Earned work without an invoice</span></button>
    </div>
    {total > 0 && <div className="doneBar">
      <div className="doneTrack" role="progressbar" aria-label="Actions done" aria-valuemin={0} aria-valuemax={total} aria-valuenow={finished}><span style={{ width: (100 * finished) / total + "%" }}/></div>
      <small>{finished === total ? "All " + total + " done for today" : finished + " of " + total + " done"}</small>
      {finished > 0 && <button className="textButton" onClick={() => save([])}>Reset</button>}
    </div>}
    {briefing.clients.length ? briefing.clients.map(client => <BriefingGroup key={client.project} client={client} live={live} open={open} source={source} marks={marks}/>)
      : <p className="toolEmpty">No late work or blocked money is recorded in this snapshot.</p>}
    {briefing.decisions > 0 && <p className="toolNote">{briefing.decisions} pending decisions also have a message ready. <button className="textButton" onClick={() => open("Follow-ups")}><ArrowRight size={14} aria-hidden="true"/>Follow-ups</button></p>}
  </section>;
}

// A one-line pointer on the Overview to the changes panel.
export function ReviewPointer({ live, open }: { live?: LiveSnapshot; open: () => void }) {
  const { baseline } = useBaseline(live);
  if (!baseline) return null;
  const count = diffBaseline(baseline, live).length;
  return <p className="reviewPointer"><History size={15} aria-hidden="true"/>{count ? count + (count === 1 ? " change" : " changes") + " since your last review on " + time(baseline.savedAt) + "." : "No changes since your last review on " + time(baseline.savedAt) + "."}
    <button className="textButton" onClick={open}><Link2 size={14} aria-hidden="true"/>{count ? "See what changed" : "Weekly status"}</button></p>;
}
