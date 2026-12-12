type InvoiceFields = { approval?: string; cap?: number | null; po?: string | null };
const normalized = (value: string) => value.trim().toLowerCase().replace(/^ready (for|to) approv(al|e)$/, "ready for approval");

export function invoiceConflicts(description: string, approval: string, fields: InvoiceFields): string[] {
  const results: string[] = [];
  if (fields.approval && approval !== "Unavailable" && normalized(fields.approval) !== normalized(approval)) {
    results.push("Description says " + approval + "; the Jira approval field says " + fields.approval + ".");
  }
  const cap = description.match(/(?:\bwith|\ba)\s+(?:a\s+)?(\d+(?:\.\d+)?)-hour period cap/i)?.[1];
  if (cap && typeof fields.cap === "number" && Number(cap) !== fields.cap) {
    results.push("Description sets a " + cap + "-hour cap; the Jira cap field says " + fields.cap + " hours.");
  }
  if (fields.po?.trim() && /required PO number is missing|obtain the required PO/i.test(description)) {
    results.push("Description records a missing or pending PO; the Jira PO field shows " + fields.po.trim() + ".");
  }
  return results;
}
