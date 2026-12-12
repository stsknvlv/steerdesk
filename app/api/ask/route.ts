import { claudeAnswer, modelName, type ChatTurn } from "../../../lib/claude-assistant";

// A small per-instance limit so a public link cannot run up the API bill.
const windowMs = 10 * 60 * 1000;
const perVisitor = 15;
const perDay = 200;
const visitors = new Map<string, number[]>();
let day = "";
let today = 0;

function allowed(visitor: string) {
  const now = Date.now();
  const stamp = new Date(now).toISOString().slice(0, 10);
  if (stamp !== day) { day = stamp; today = 0; visitors.clear(); }
  const recent = (visitors.get(visitor) ?? []).filter(at => now - at < windowMs);
  if (recent.length >= perVisitor || today >= perDay) return false;
  visitors.set(visitor, [...recent, now]);
  today += 1;
  return true;
}

export async function POST(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && origin !== "http://" + host && origin !== "https://" + host)) {
    return Response.json({ error: "Cross-origin requests are disabled." }, { status: 403 });
  }
  if (process.env.STEERDESK_CLAUDE === "off") return Response.json({ error: "Claude is switched off." }, { status: 503 });
  let body: { question?: unknown; scope?: unknown; history?: unknown };
  try { body = await request.json(); }
  catch { return Response.json({ error: "Enter a valid question." }, { status: 400 }); }
  const question = typeof body.question === "string" ? body.question.trim() : "";
  const scope = typeof body.scope === "string" ? body.scope : "all";
  if (!question || question.length > 500) return Response.json({ error: "Enter a question of up to 500 characters." }, { status: 400 });
  const history: ChatTurn[] = (Array.isArray(body.history) ? body.history : []).slice(-6)
    .filter((turn): turn is ChatTurn => typeof turn?.question === "string" && typeof turn?.answer === "string")
    .map(turn => ({ question: turn.question.slice(0, 500), answer: turn.answer.slice(0, 3000) }));
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!allowed(visitor)) return Response.json({ error: "Question limit reached. Try again later." }, { status: 429 });
  const started = performance.now();
  try {
    const result = await claudeAnswer(question, scope, history);
    return Response.json({ ...result, modelName: modelName(result.model), elapsedMs: Math.round(performance.now() - started) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Claude assistant failed:", error instanceof Error ? error.message : error);
    return Response.json({ error: "Claude is unavailable. The local assistant answered instead." }, { status: 502 });
  }
}
