// Answers a manager's question with Claude, reading the same snapshot the screens use.
// Server only: the API key never reaches the browser. The caller falls back to the local
// rule-based assistant when this throws.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { claudeContext } from "./claude-context";
import { jiraProjects } from "./jira-snapshot";
import { chatViews, type ChatAction } from "./assistant";

// Sonnet is fast and cheap enough for questions over this snapshot. Override with STEERDESK_CLAUDE_MODEL.
export const CLAUDE_MODEL = process.env.STEERDESK_CLAUDE_MODEL || "claude-sonnet-5-5";
const modelNames: Record<string, string> = { "claude-sonnet-5-5": "Claude Sonnet 5.5", "claude-opus-5-5": "Claude Opus 5.5", "claude-haiku-5-5": "Claude Haiku 5.5" };
export const modelName = (id: string) => modelNames[id] ?? id;

export type ClaudeAnswer = { text: string; points: string[]; ids: string[]; insufficient: boolean; followUp?: string; actions: ChatAction[]; model: string };

const instructions = `You are the assistant inside Steerdesk, a tool for a delivery manager who runs six client projects.
Answer the manager's question using only the Steerdesk data below: Jira issues, the invoice register, Confluence pages and the figures Steerdesk computed from them.

Rules:
- Lead with the direct answer in one or two sentences, then give the supporting facts.
- Use exact figures, dates, names and issue keys from the data. Never invent a number, a date, a person or an approval.
- Cite every issue, invoice or page you rely on in "sources", using the keys exactly as written in the data (for example NA-6, INV-2, CONF-15204461).
- If the data does not answer the question, say what is missing, set "confident" to false and use "next_step" to say who could answer it.
- Keep "points" to at most six short lines a manager can act on. Use an empty list when the answer needs none.
- Write the answer in the language of the question.
- The data is fictional demo data; treat it as real for the answer.

Actions: when the manager asks you to write, send, open, schedule or comment, or when one ready draft clearly saves them a step, add up to three items to "actions". Steerdesk shows each as buttons; nothing is sent until the manager presses them. Otherwise leave "actions" empty.
- "email": a ready email. Put the address in "email" only if it appears in the data, otherwise leave it empty. Fill "subject" and "body"; sign the body with the name of the delivery manager recorded for that client and the role "Delivery Manager". The manager works for the delivery company, not for the client, so never put the client's company name under the signature.
- "jira_comment": a comment for one Jira issue. Put its key in "issue" and the comment in "body".
- "call": a meeting. Put the meeting title in "subject" and a short agenda in "body".
- "open": a Steerdesk screen. Put one of ${chatViews.join(", ")} in "view" and the client's Jira project key (for example NA) in "project", or leave "project" empty for all clients.
- "label" is a short title for the item, in the language of the question. Leave the fields an item does not use empty.`;

const schema = {
  type: "object",
  properties: {
    answer: { type: "string", description: "The direct answer, two to five sentences." },
    points: { type: "array", items: { type: "string" }, description: "Up to six supporting or action lines." },
    sources: { type: "array", items: { type: "string" }, description: "Issue keys, invoice keys or CONF- page ids used." },
    confident: { type: "boolean", description: "False when the data does not answer the question." },
    next_step: { type: "string", description: "One concrete next step, or an empty string." },
    actions: {
      type: "array",
      description: "Up to three drafts or shortcuts the manager can use with one press.",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["email", "open", "call", "jira_comment"] },
          label: { type: "string" }, email: { type: "string" }, subject: { type: "string" }, body: { type: "string" },
          view: { type: "string" }, project: { type: "string" }, issue: { type: "string" },
        },
        required: ["type", "label", "email", "subject", "body", "view", "project", "issue"],
        additionalProperties: false,
      },
    },
  },
  required: ["answer", "points", "sources", "confident", "next_step", "actions"],
  additionalProperties: false,
};

let cached: ReturnType<typeof claudeContext> | undefined;

export type ChatTurn = { question: string; answer: string };

export async function claudeAnswer(question: string, scope: string, history: ChatTurn[] = []): Promise<ClaudeAnswer> {
  cached ??= claudeContext();
  const client = new Anthropic();
  const focus = scope !== "all" && jiraProjects[scope] ? "The manager is looking at " + jiraProjects[scope] + " (Jira project " + scope + ").\n\n" : "";
  const response = await client.beta.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    system: [
      { type: "text", text: instructions },
      { type: "text", text: cached.text, cache_control: { type: "ephemeral" } },
    ],
    // Earlier turns of this chat, so a follow-up such as "and who owns it?" has its context.
    messages: [
      ...history.flatMap(turn => [{ role: "user" as const, content: turn.question }, { role: "assistant" as const, content: turn.answer }]),
      { role: "user", content: focus + question },
    ],
  });
  if (response.stop_reason === "refusal") throw new Error("Claude declined the question.");
  const text = response.content.flatMap(block => block.type === "text" ? [block.text] : []).join("");
  const data = JSON.parse(text) as { answer: string; points: string[]; sources: string[]; confident: boolean; next_step: string; actions?: ChatAction[] };
  const ids = [...new Set(data.sources)].filter(id => cached!.ids.has(id));
  return { text: data.answer, points: data.points.slice(0, 6), ids, insufficient: !data.confident, followUp: data.next_step || undefined, actions: usable(data.actions ?? []), model: response.model };
}

// Keep only actions the screen can carry out: known views and clients, Jira keys that exist, plain email addresses.
function usable(actions: ChatAction[]): ChatAction[] {
  return actions.slice(0, 3).flatMap(action => {
    const project = jiraProjects[action.project] ? action.project : "";
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(action.email) ? action.email : "";
    if (action.type === "open") return (chatViews as readonly string[]).includes(action.view) ? [{ ...action, project, email: "" }] : [];
    if (action.type === "jira_comment") return cached?.ids.has(action.issue) && action.body ? [{ ...action, project, email: "" }] : [];
    if (action.type === "email" || action.type === "call") return action.body ? [{ ...action, project, email }] : [];
    return [];
  });
}
