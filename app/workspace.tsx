"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Activity, ArrowDownToLine, ArrowRight, ArrowUpRight, BarChart3, CircleAlert, Clock3, FileText, Layers3, LayoutDashboard, Link2, Sparkles, Target, Timer, X } from "lucide-react";
import { analyze } from "../lib/metrics";
import { sources, status, tickets, type Source } from "../lib/project";
import { prompts, type Answer } from "../lib/delivery";

const tabs = [
  ["Overview", LayoutDashboard], ["AI Assistant", Sparkles], ["Process Analysis", BarChart3],
  ["Reports", FileText], ["Business Impact", Timer], ["Integrations", Link2],
] as const;
type Tab = typeof tabs[number][0];
const metrics = analyze(tickets);
const hours = (value: number | null) => value === null ? "—" : value + "h";
type Report = { markdown: string; elapsedMs: number };
type Run = { manual: number; seconds: number; gain: number; date: string };

async function post<T>(path: string, question?: string): Promise<T> {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Request failed. Please retry.");
  return data;
}

export default function Workspace({ engine }: { engine: string }) {
  const [tab, setTab] = useState<Tab>("Overview");
  const [source, setSource] = useState<Source | null>(null);
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<(Answer & { elapsedMs: number }) | null>(null);
  const [asked, setAsked] = useState("");
  const [draft, setDraft] = useState<Report | null>(null);
  const [opened, setOpened] = useState<number | null>(null);
  const [manual, setManual] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [busy, setBusy] = useState<"ask" | "report" | "">("");
  const [errors, setErrors] = useState({ ask: "", report: "" });
  useEffect(() => {
    try { setRuns(JSON.parse(localStorage.getItem("deliveryflow-runs-v1") ?? "[]")); } catch { /* Storage is optional. */ }
  }, []);

  function cite(id: string) {
    const record = sources.find(item => item.id === id);
    if (record) setSource(record);
  }

  async function ask(value: string) {
    if (!value.trim() || busy) return;
    setQuestion(value);
    setAsked(value);
    setReply(null);
    setBusy("ask");
    setErrors(current => ({ ...current, ask: "" }));
    try { setReply(await post("/api/assistant", value)); }
    catch (error) { setErrors(current => ({ ...current, ask: String((error as Error).message) })); }
    finally { setBusy(""); }
  }

  async function generate() {
    if (busy || opened !== null) return;
    setBusy("report");
    setErrors(current => ({ ...current, report: "" }));
    const start = performance.now();
    try {
      setDraft(await post("/api/report"));
      setOpened(start);
    } catch (error) { setErrors(current => ({ ...current, report: String((error as Error).message) })); }
    finally { setBusy(""); }
  }

  function record(event: FormEvent) {
    event.preventDefault();
    if (opened === null || !manual || Number(manual) <= 0) return;
    const seconds = (performance.now() - opened) / 1000;
    const run = { manual: Number(manual), seconds, gain: Number(manual) * 60 - seconds, date: new Date().toISOString() };
    const updated = [run, ...runs].slice(0, 30);
    setRuns(updated);
    setOpened(null);
    try { localStorage.setItem("deliveryflow-runs-v1", JSON.stringify(updated)); } catch { /* Storage is optional. */ }
  }

  const heading = {
    Overview: ["Delivery overview", "Track sprint progress, workflow signals, and delivery risks."],
    "AI Assistant": ["Project assistant", "Get answers with traceable evidence from the Orbit Billing snapshot."],
    "Process Analysis": ["Process analysis", "Measure how work moves using recorded issue status transitions."],
    Reports: ["Delivery reports", "Generate and review a manager-ready sprint update."],
    "Business Impact": ["Business impact", "Compare a manual baseline with measured report generation and review time."],
    Integrations: ["Integrations", "See where the data comes from and what is ready for a future pilot."],
  }[tab];

  const evidence = (ids: string[]) => <div className="pills">{ids.map(id => <button key={id} onClick={() => cite(id)}><Link2 size={12}/>{id}</button>)}</div>;

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="logo"><Layers3 size={21}/></span><div>Steerdesk<small>Delivery intelligence</small></div></div>
      <div className="workspace"><div className="projectIcon">O</div><div><strong>Orbit Billing</strong><small>Demo workspace</small></div></div>
      <div className="navLabel">WORKSPACE</div>
      <nav aria-label="Workspace">{tabs.map(([name, Icon]) => <button key={name} aria-current={tab === name ? "page" : undefined} className={tab === name ? "selected" : ""} onClick={() => setTab(name)}><Icon size={18}/>{name}</button>)}</nav>
      <div className="sidebarFoot"><span className="dot"/> Synthetic data only</div>
    </aside>
    <main>
      <div className="top"><span>Workspace <span className="slash">/</span> {tab}</span><span className="mode"><span className="dot"/> Demo workspace</span></div>
      <div className="content">
        <header className="heading"><div><div className="context">ORBIT BILLING <span>·</span> SPRINT 08</div><h1>{heading[0]}</h1><p>{heading[1]}</p></div>
          {tab === "Overview" && <button className="primary" onClick={() => setTab("AI Assistant")}><Sparkles size={16}/> Ask assistant</button>}</header>

        {tab === "Overview" && <>
          <div className="stats">
            {[
              ["Sprint completion", Math.round(100 * metrics.done / metrics.total) + "%", metrics.done + " of " + metrics.total + " issues done", Target],
              ["Blocked issues", metrics.blocked.length, "Settlement dependency", CircleAlert],
              ["Median cycle time", hours(metrics.cycle), metrics.cycleCount + " completed issues", Clock3],
              ["Longest active stage", hours(metrics.bottleneck?.medianHours ?? null), metrics.bottleneck?.stage ?? "Insufficient visits", Activity],
            ].map(([label, value, detail, Icon]) => { const MetricIcon = Icon as typeof Target; return <section className="card stat" key={String(label)}><div><MetricIcon size={17}/>{String(label)}</div><strong>{String(value)}</strong><small>{String(detail)}</small></section>; })}
          </div>
          <div className="split"><section className="card panel"><div className="sectionTitle"><div><h2>Workflow performance</h2><p>Median time per completed status visit</p></div><button className="textButton" onClick={() => setTab("Process Analysis")}>View analysis <ArrowUpRight size={14}/></button></div><Flow /></section>
          <section className="card panel"><div className="sectionTitle"><div><h2>Delivery risks</h2><p>Open signals in the snapshot</p></div></div>
            <div className="risk"><CircleAlert size={17}/><div><strong>Settlement testing blocked</strong><p>FinEdge sandbox access is pending. One downstream issue is waiting.</p>{evidence(["ORB-104","ORB-105","DOC-02"])}</div></div>
            <div className="risk review"><Clock3 size={17}/><div><strong>Audit export awaiting sign-off</strong><p>The export is still in review at the snapshot date.</p>{evidence(["ORB-106"])}</div></div>
          </section></div>
          <section className="card panel"><div className="sectionTitle"><div><h2>Sprint issues</h2><p>Snapshot · 27 Nov 2026, 16:00 UTC</p></div></div><div className="tableWrap"><table><thead><tr><th>Issue</th><th>Summary</th><th>Status</th></tr></thead><tbody>
            {tickets.map(ticket => <tr key={ticket.id}><td><button className="textButton" onClick={() => cite(ticket.id)}>{ticket.id}</button></td><td>{ticket.title}</td><td><span className={"badge " + status(ticket).toLowerCase().replaceAll(" ","-")}>{status(ticket)}</span></td></tr>)}
          </tbody></table></div></section>
        </>}

        {tab === "AI Assistant" && <section className="card panel assistant"><div className="sectionTitle"><div><h2>Ask about Orbit Billing</h2><p>{engine} · English questions · synthetic sources</p></div><span className="featureIcon"><Sparkles size={20}/></span></div>
          <div className="suggestions">{prompts.map(prompt => <button disabled={!!busy} key={prompt} onClick={() => ask(prompt)}>{prompt}<ArrowRight size={14}/></button>)}</div>
          <form className="ask" onSubmit={event => { event.preventDefault(); void ask(question); }}><input aria-label="Project question" value={question} onChange={event => setQuestion(event.target.value)} maxLength={500} placeholder="Ask about a blocker, workflow, or issue ID…"/><button className="primary" disabled={!!busy || !question.trim()}>Ask <ArrowRight size={16}/></button></form>
          {busy === "ask" && <p role="status">Checking project evidence…</p>}
          {errors.ask && <p role="alert">{errors.ask}</p>}
          {reply && <div className="answer" aria-live="polite"><small>{asked}</small><h3>{reply.insufficient ? "Insufficient evidence" : "Project answer"}</h3><p>{reply.text}</p>{reply.followUp && <p><strong>Follow-up</strong> · {reply.followUp}</p>}{evidence(reply.ids)}<small>{reply.engine} · {reply.elapsedMs.toFixed(1)} ms server processing</small></div>}
          <h3>Project documents</h3>{evidence(sources.filter(item => item.kind === "Document").map(item => item.id))}
        </section>}

        {tab === "Process Analysis" && <><section className="card panel"><h2>Time in status</h2><p>Elapsed calendar hours. Repeat visits count separately. Current visits are excluded from the medians.</p><Flow /></section>
          <section className="card panel"><h2>Open status visits</h2><p>Age as of 27 Nov 2026, 16:00 UTC.</p><div className="tableWrap"><table><thead><tr><th>Issue</th><th>Status</th><th>Age</th></tr></thead><tbody>
            {metrics.flow.flatMap(row => row.current.map(item => <tr key={item.id}><td><button className="textButton" onClick={() => cite(item.id)}>{item.id}</button></td><td>{row.stage}</td><td>{hours(item.hours)}</td></tr>))}
          </tbody></table></div></section></>}

        {tab === "Reports" && <section className="card panel"><div className="sectionTitle"><div><h2>Sprint 08 delivery brief</h2><p>Draft from the project records and computed metrics.</p></div><button className="primary" disabled={!!busy || opened !== null} onClick={generate}><FileText size={16}/>{busy === "report" ? "Generating…" : "Generate report"}</button></div>
          {errors.report && <p role="alert">{errors.report}</p>}
          {draft && <><pre className="report">{draft.markdown}</pre><div className="actions"><a className="secondary" style={{ textDecoration: "none" }} href="/api/report" download="orbit-sprint-08.md"><ArrowDownToLine size={16}/> Download Markdown</a><small>{draft.elapsedMs.toFixed(1)} ms server processing</small></div>{evidence(sources.map(item => item.id))}</>}
          {opened !== null && <form className="timer" onSubmit={record}><h3>Finish review and record timing</h3><p>The timer includes the request and the time you spend reviewing this draft.</p><label>Manual baseline in minutes <input required type="number" min="0.1" max="480" step="0.1" value={manual} onChange={event => setManual(event.target.value)} /></label><div className="actions"><button className="primary">Record completed review</button><button type="button" className="secondary" onClick={() => setOpened(null)}>Discard timing</button></div></form>}
        </section>}

        {tab === "Business Impact" && <section className="card panel"><div className="sectionTitle"><div><h2>Report timing comparisons</h2><p>Saved in this browser. Manual baselines are entered by the reviewer.</p></div><button className="secondary" onClick={() => setTab("Reports")}>Open reports <ArrowRight size={15}/></button></div>
          {runs.length ? <div className="tableWrap"><table><thead><tr><th>Run</th><th>Manual baseline</th><th>Generation + review</th><th>Difference</th></tr></thead><tbody>{runs.map((run,i) => <tr key={run.date + i}><td>{new Date(run.date).toLocaleString("en-GB")}</td><td>{run.manual.toFixed(1)} min</td><td>{run.seconds.toFixed(1)} s</td><td>{run.gain > 0 ? "+" : ""}{run.gain.toFixed(1)} s</td></tr>)}</tbody></table></div> : <p className="empty">No timed reviews yet. Generate a report and record a completed review to see a comparison.</p>}
        </section>}

        {tab === "Integrations" && <section className="card panel"><h2>Data access</h2><p>Orbit Billing uses local synthetic records in every workspace view.</p>
          {[["Jira Cloud", "Read-only adapter prepared", "Issue details and paginated issue changelogs. No tenant is connected."], ["Confluence Cloud", "Read-only adapter prepared", "Page retrieval by ID. No tenant is connected."], ["OpenAI", engine, "Optional server configuration runs the assistant against synthetic records only."], ["GitHub", "Planned", "Pull request and review events for a future pilot."]].map(([name,state,detail]) => <div className="integration" key={name}><strong>{name}</strong><span className="badge">{state}</span><p>{detail}</p></div>)}
        </section>}
      </div>
    </main>
    {source && <dialog open className="sourceDialog" aria-label="Source evidence" onKeyDown={event => { if (event.key === "Escape") setSource(null); }}><div className="sectionTitle"><div><small>{source.kind} · {source.id} · Synthetic</small><h2>{source.title}</h2></div><button className="secondary" autoFocus aria-label="Close source" onClick={() => setSource(null)}><X size={18}/></button></div><p>{source.body}</p>
      {tickets.find(ticket => ticket.id === source.id)?.history.map((entry, i) => <div className="history" key={i}><span>{entry.status}</span><time>{entry.at.replace("T"," ").slice(0,16)} UTC</time></div>)}
    </dialog>}
  </div>;
}

function Flow() {
  const max = Math.max(1, ...metrics.flow.map(row => row.medianHours ?? 0));
  return <div className="flow">{metrics.flow.map(row => <div key={row.stage} className="flowRow"><div><strong>{row.stage}</strong><span>{hours(row.medianHours)} <small>· {row.visits} visits</small></span></div><div className="track"><div className={row.stage === metrics.bottleneck?.stage ? "longest" : ""} style={{ width: (row.medianHours ?? 0) / max * 100 + "%" }}/></div></div>)}</div>;
}
