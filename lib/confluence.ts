// Confluence space "Steerdesk Delivery": the documentation the app reads and cites.
// Page bodies are light Markdown produced by `markdown()` in live-snapshot.ts, both for the
// offline snapshot and for a live refresh, so the two render the same way.

export type DocKind = "home" | "procedure" | "client" | "record";
export type DocPage = { id: string; title: string; kind: DocKind; project: string | null; parentId: string | null; url: string; body: string };

export const CONFLUENCE_SPACE = {
  key: "SD",
  id: "15204354",
  name: "Steerdesk Delivery",
  url: "https://stsknvlv.atlassian.net/wiki/spaces/SD",
};

export const PROCEDURE_PAGE_ID = "15269889";
export const docId = (pageId: string) => "CONF-" + pageId;
export const pageUrl = (pageId: string) => CONFLUENCE_SPACE.url + "/pages/" + pageId;

// Known pages and the client project each belongs to. Pages created later inherit the
// project of their parent page.
export const knownPages: Record<string, { kind: DocKind; project: string | null }> = {
  "15204461": { kind: "home", project: null },
  [PROCEDURE_PAGE_ID]: { kind: "procedure", project: null },
  "15335425": { kind: "client", project: "AMC" },
  "15368193": { kind: "client", project: "BL" },
  "15400961": { kind: "client", project: "CPRG" },
  "15400980": { kind: "client", project: "HES" },
  "15302657": { kind: "client", project: "NA" },
  "15204547": { kind: "client", project: "SFG" },
  "15433730": { kind: "record", project: "NA" },
  "15466497": { kind: "record", project: "AMC" },
  "15368212": { kind: "record", project: "BL" },
  "15499265": { kind: "record", project: "SFG" },
};

// Scenario records the assistant cites next to Jira.
export const RELEASE_NOTES_PAGE_ID = "15433730";
export const PORTAL_CRITERIA_PAGE_ID = "15466497";

export function classifyPages(pages: { id: string; title: string; parentId: string | null; body: string }[]): DocPage[] {
  const byId = new Map(pages.map(page => [page.id, page]));
  const projectOf = (id: string | null, depth = 0): string | null => {
    if (!id || depth > 5) return null;
    if (Object.hasOwn(knownPages, id)) return knownPages[id].project;
    return projectOf(byId.get(id)?.parentId ?? null, depth + 1);
  };
  return pages.map(page => ({
    ...page,
    kind: knownPages[page.id]?.kind ?? "record",
    project: projectOf(page.id),
    url: pageUrl(page.id),
  }));
}

const kindOrder: Record<DocKind, number> = { home: 0, procedure: 1, client: 2, record: 3 };
export function docsForScope(docs: DocPage[], scope: string): DocPage[] {
  return docs
    .filter(doc => scope === "all" || doc.project === scope || doc.kind === "procedure")
    .sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind] || a.title.localeCompare(b.title));
}
