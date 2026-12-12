// Rule-based intent recognition for the local portfolio assistant.
// No model calls. Each intent is a small set of phrasings; the first match in `classifyIntent` wins.

export type Intent =
  | "invoice" | "dependency" | "release" | "review-first" | "overdue" | "bottleneck" | "status-list"
  | "ticket" | "unsupported" | "unknown";

export const normalize = (question: string) => question.toLowerCase()
  .replace(/[’']/g, "")
  .replace(/[^a-z0-9\- ]+/g, " ")
  .replace(/\s+/g, " ").trim();

export const issueIds = (q: string) => [...new Set([...q.matchAll(/\b([a-z]{2,5})-(\d+)\b/g)].map(m => (m[1] + "-" + m[2]).toUpperCase()))];

const invoiceWords = /\b(invoices?|billing|bill|bills|billed|inv-\d+|purchase order|po number|worklogs?|timesheets?|draft amount|amount|hours? logged|logged hours|hours|rates?|duplicat\w*|hour cap)\b|\bpo\b/;
const dependencyWords = /\b(erp|portal|cleanup|clean up|dependen\w*|depends?|waiting (on|for)|wait(s|ing)? for|prerequisite|prerequisites)\b/;
const releaseWords = /\b(release|launch|launched|go live|golive|go-live|live date|production|ship|shipped|deploy\w*|rollout|cutover|sign ?off|approved date)\b/;
const reviewFirstWords = /\b(first|start|attention|priorit\w*|urgent|focus|worr\w+|biggest|top|risks?|risky|flagged|flags?|signals?|at risk|red flags?|concerns?|status summary|summary|summari[sz]e|overview)\b|what (should|do) i (check|review|look|open)|where (should|do) i (start|look)|what needs|how (is|are) (the )?(project|projects|things|it|work|delivery) (going|doing)|any (problems?|issues? to)/;
const overdueWords = /\b(overdue|late|past due|behind schedule|missed (the )?(due )?dates?|slipp\w*)\b/;
const bottleneckWords = /bottleneck|time in status|spends? the most time|spend the most time|slowest|cycle time|lead time|how long does|velocity/;
const statusWords = /\b(in progress|in review|done|completed|finished|backlog|to do|todo|blocked|open)\b/;
const listVerbs = /^(which|list|show|what|any|how many|are there|is there|is anything|are any|anything)\b/;

// Topics the snapshot cannot answer, with the source that would be needed.
export const unsupportedTopics: { pattern: RegExp; topic: string; missing: string; ask: string }[] = [
  { pattern: /\b(budget|cost|costs|spend|expensive|margin|profit)\b/, topic: "budget and cost",
    missing: "Budgets and cost records are not imported. Only invoice drafts from the Jira INV register are available.",
    ask: "Can Finance share the approved budget or cost report for this client?" },
  { pattern: /\b(who|owner|owns|assignee|assigned|responsible|accountable)\b/, topic: "ownership",
    missing: "Assignees and owners are not imported from Jira. Role names appear only in some issue descriptions.",
    ask: "Who is the accountable owner for this item? Please confirm it with the project manager." },
  { pattern: /\b(capacity|headcount|utili[sz]ation|team size|resourc\w+)\b/, topic: "capacity",
    missing: "Capacity and staffing data are not part of the imported fields.",
    ask: "Which staffing or capacity record should be used for this question?" },
  { pattern: /\b(customer|client|stakeholder)s?\b.*\b(approv\w*|feedback|satisf\w*|happy|unhappy|say|said|think|thinks|complain\w*|accept\w*|sign\w*)\b/, topic: "client approval",
    missing: "No client approval or feedback record was found among the imported Jira issues or the selected Confluence page.",
    ask: "Where is the client approval recorded, and who can confirm it?" },
  { pattern: /\b(tests?|testing|qa|regression)\b.*\b(pass\w*|fail\w*|results?|green|red|coverage)\b|\b(pass\w*|fail\w*)\b.*\btests?\b/, topic: "test results",
    missing: "Test results and QA reports are not imported. Jira shows only the status of testing work items.",
    ask: "Can the QA Lead share the latest regression and reconciliation results?" },
  { pattern: /what changed|changes? since|since (last|yesterday)|last week|this week|recent (changes|updates|activity)/, topic: "recent changes",
    missing: "The recorded Jira transitions are dominated by workspace setup activity, so they do not give a reliable summary of recent delivery changes.",
    ask: "Can the project owner share the confirmed changes for this period?" },
  { pattern: /\b(when|eta|deadline|due|date|schedule|finish|complete by)\b/, topic: "dates",
    missing: "Jira due dates exist only for some issues, and a due date alone is not an approved plan.",
    ask: "Can the project owner confirm the current agreed date?" },
];

export function classifyIntent(question: string, scope: string): Intent {
  const q = normalize(question);
  if (!q) return "unknown";
  const ids = issueIds(q);
  const nonInvoiceIds = ids.filter(id => !id.startsWith("INV-"));
  const atlasIds = nonInvoiceIds.filter(id => id.startsWith("AMC-"));
  // Invoice questions: an INV id, or billing words without a specific delivery issue.
  if (ids.some(id => id.startsWith("INV-")) || (invoiceWords.test(q) && !nonInvoiceIds.length)) return "invoice";
  // Atlas dependency: two Atlas issues, or one with a blocking/relationship question.
  if (atlasIds.length >= 2 || (atlasIds.length && /\b(block\w*|relat\w*|link\w*|depend\w*|wait\w*)\b/.test(q))) return "dependency";
  if (nonInvoiceIds.length) {
    if (releaseWords.test(q) && !/\b(why|flagged|overdue|late|status|due)\b/.test(q)) return "release";
    return "ticket";
  }
  if (dependencyWords.test(q)) return "dependency";
  if (releaseWords.test(q) || (scope === "NA" && /\bready\b/.test(q))) return "release";
  if (overdueWords.test(q)) return "overdue";
  if (bottleneckWords.test(q)) return "bottleneck";
  if (statusWords.test(q) && listVerbs.test(q)) return "status-list";
  if (unsupportedTopics.some(topic => topic.topic !== "dates" && topic.pattern.test(q))) return "unsupported";
  if (reviewFirstWords.test(q)) return "review-first";
  if (unsupportedTopics.some(topic => topic.pattern.test(q))) return "unsupported";
  return "unknown";
}

export function matchUnsupported(question: string) {
  const q = normalize(question);
  return unsupportedTopics.find(topic => topic.pattern.test(q));
}

export function statusListStage(question: string) {
  const q = normalize(question);
  if (/in progress/.test(q)) return "In Progress" as const;
  if (/in review/.test(q)) return "In review" as const;
  if (/blocked/.test(q)) return "Blocked" as const;
  if (/backlog|to do|todo/.test(q)) return "To Do" as const;
  if (/\bopen\b/.test(q)) return "Open" as const;
  return "Done" as const;
}
