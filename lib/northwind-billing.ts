export type WorkEntry = { issue: string; started: string; seconds: number; description: string };
export type BillingCheck = {
  rawHours: number; reviewedHours: number; ratedHours: number; duplicateHours: number;
  unpricedHours: number; cap: number; modeledUsd: number; draftUsd: number | null;
  differenceUsd: number | null; missingPo: boolean; ids: string[]; start: string; end: string;
};

export function checkNorthwindBilling(rules: string, entries: WorkEntry[], draftUsd: number | null): BillingCheck | null {
  const period = rules.match(/Billing period in this example:\s*(\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2})/i);
  const cap = Number(rules.match(/Hour cap:[*\s]*(\d+(?:\.\d+)?) hours/i)?.[1]);
  const interval = Number(rules.match(/Rounding:[*\s]*to the nearest (\d+(?:\.\d+)?) hour/i)?.[1]);
  const ratesLine = rules.match(/Rates \(USD\/hour\):[*\s]*([^\n.]+)/i)?.[1];
  if (!period || !Number.isFinite(cap) || !(interval > 0) || !ratesLine) return null;
  const rates = new Map([...ratesLine.matchAll(/(?:^|,)\s*([a-z ]+?)\s+(\d+(?:\.\d+)?)(?=,|$)/gi)]
    .map(([, role, amount]) => [role.trim().toLowerCase(), Number(amount)]));
  if (!rates.size || rates.size !== ratesLine.split(",").length) return null;
  const [, start, end] = period;
  if (start > end || entries.some(entry => !Number.isFinite(Date.parse(entry.started)) || !(entry.seconds > 0))) return null;
  const selected = entries.filter(entry => entry.started.slice(0,10) >= start && entry.started.slice(0,10) <= end);
  if (!selected.length) return null;
  const seen = new Set<string>();
  let rawSeconds = 0, cleanSeconds = 0, ratedSeconds = 0, cents = 0;
  for (const entry of selected) {
    rawSeconds += entry.seconds;
    const comment = entry.description.trim();
    const fingerprint = JSON.stringify([entry.issue, entry.started, entry.seconds, comment]);
    if (comment && seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    cleanSeconds += entry.seconds;
    const role = comment.match(/^[^(:]+\(([^)]+)\):/)?.[1]?.trim().toLowerCase() ?? "";
    const rate = rates.get(role);
    // The guide specifies the increment but not its aggregation level. Price aligned entries only.
    if (rate === undefined || entry.seconds % (interval * 3600) !== 0) continue;
    ratedSeconds += entry.seconds;
    cents += Math.round(entry.seconds / 3600 * rate * 100);
  }
  return { rawHours: rawSeconds / 3600, reviewedHours: cleanSeconds / 3600, ratedHours: ratedSeconds / 3600,
    duplicateHours: (rawSeconds - cleanSeconds) / 3600, unpricedHours: (cleanSeconds - ratedSeconds) / 3600,
    cap, modeledUsd: cents / 100, draftUsd, differenceUsd: draftUsd === null ? null : (Math.round(draftUsd * 100) - cents) / 100,
    missingPo: /PO number:[*\s]*required[^\n]*not received/i.test(rules),
    ids: ["INV-2", "NA-1", ...new Set(selected.map(entry => entry.issue).filter(id => id !== "NA-1"))],
    start, end };
}

export function billingSummary(check: BillingCheck) {
  const delta = check.differenceUsd === null ? "The draft amount is unavailable."
    : check.differenceUsd === 0 ? "The modeled subtotal matches the draft amount."
    : "The Jira draft differs from the modeled subtotal by USD " + Math.abs(check.differenceUsd).toFixed(2) + ".";
  return check.rawHours + " raw hours, " + check.reviewedHours + " after excluding " + check.duplicateHours +
    " possible duplicate hours, and " + check.ratedHours + " priced hours. " +
    "The cleaned total is " + (check.reviewedHours > check.cap ? "above" : "within") + " the " + check.cap +
    "-hour cap in the NA-1 billing rules. Modeled subtotal: USD " + check.modeledUsd.toFixed(2) + ". " + delta +
    (check.unpricedHours ? " " + check.unpricedHours + " hours remain unpriced because the rate or rounding treatment is unresolved." : "") +
    (check.missingPo ? " The NA-1 billing rules record the required PO as not received." : "");
}
