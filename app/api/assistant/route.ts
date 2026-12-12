import { answer } from "../../../lib/delivery";
import { sources } from "../../../lib/project";
import { openAIAnswer } from "../../../lib/adapters";

export async function POST(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && origin !== "http://" + host && origin !== "https://" + host)) {
    return Response.json({ error: "Cross-origin requests are disabled." }, { status: 403 });
  }
  let question: unknown;
  try { question = (await request.json()).question; }
  catch { return Response.json({ error: "Enter a valid question." }, { status: 400 }); }
  if (typeof question !== "string" || !question.trim() || question.length > 500) {
    return Response.json({ error: "Enter a question of up to 500 characters." }, { status: 400 });
  }
  const started = performance.now();
  try {
    const useOpenAI = process.env.DELIVERYFLOW_ASSISTANT === "openai";
    const key = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_MODEL;
    if (useOpenAI && (!key || !model)) return Response.json({ error: "The OpenAI adapter is not configured." }, { status: 503 });
    const result = useOpenAI ? await openAIAnswer(question, sources, key!, model!) : answer(question.trim());
    return Response.json({ ...result, elapsedMs: performance.now() - started });
  } catch {
    return Response.json({ error: "The selected assistant is unavailable. Retry or switch to local demo mode." }, { status: 502 });
  }
}
