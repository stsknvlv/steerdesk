import assert from "node:assert/strict";
import test from "node:test";
import { markdown, plain } from "../lib/live-snapshot";

const adf = { type: "doc", content: [
  { type: "paragraph", content: [{ type: "text", text: "Client:", marks: [{ type: "strong" }] }, { type: "text", text: " Northwind" }, { type: "hardBreak" }, { type: "text", text: "Status: Needs Review" }] },
  { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Steerdesk review criteria" }] },
  { type: "bulletList", content: [
    { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "First check" }] }] },
    { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "Guide", marks: [{ type: "link", attrs: { href: "https://example.com/guide" } }] }] }] },
  ] },
] };

test("Jira descriptions keep headings, bold text, lists and links for display", () => {
  assert.equal(markdown(adf).trim(), "**Client:** Northwind\nStatus: Needs Review\n\n## Steerdesk review criteria\n\n* First check\n* [Guide](https://example.com/guide)");
});

test("business rules still read the plain text", () => {
  assert.doesNotMatch(plain(adf), /\*\*|##/);
  assert.match(plain(adf), /Client: Northwind/);
});
