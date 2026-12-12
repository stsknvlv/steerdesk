import "server-only";
import { checkNorthwindBilling, type WorkEntry } from "./northwind-billing";
import { JiraReadAdapter, ConfluenceReadAdapter } from "./adapters";
import { jiraProjects } from "./jira-snapshot";
import { buildLiveSnapshot, markdown, plain, type RemoteChange, type RemoteIssue } from "./live-snapshot";
import { CONFLUENCE_SPACE, PROCEDURE_PAGE_ID, classifyPages } from "./confluence";

const keys = Object.keys(jiraProjects);
const query = '(project in (' + keys.join(",") + ') OR (project = INV AND parent = INV-1)) ORDER BY key ASC';

export async function refreshJira(email: string, token: string) {
  class PortfolioReader extends JiraReadAdapter {
    async worklogs(issue: string) {
      const records: WorkEntry[] = [];
      for (let page = 0; page < 10; page++) {
        const result = await this.get<{ total: number; worklogs: { started: string; timeSpentSeconds: number; comment?: unknown }[] }>(
          "/rest/api/3/issue/" + encodeURIComponent(issue) + "/worklog?maxResults=100&startAt=" + records.length);
        records.push(...result.worklogs.map(row => ({ issue, started: row.started, seconds: row.timeSpentSeconds, description: plain(row.comment) })));
        if (records.length >= result.total) return records;
        if (!result.worklogs.length) break;
      }
      throw new Error("Incomplete worklog retrieval");
    }

    async search() {
      const issues: RemoteIssue[] = [];
      let cursor: string | undefined;
      const seen = new Set<string>();
      for (let page = 0; page < 10; page++) {
        const params = new URLSearchParams({ jql: query, maxResults: "100", fields: "summary,description,created,status,duedate,issuelinks,customfield_10198,customfield_10098,customfield_10131" });
        if (cursor) params.set("nextPageToken", cursor);
        const result = await this.get<{ issues: RemoteIssue[]; isLast?: boolean; nextPageToken?: string }>("/rest/api/3/search/jql?" + params);
        issues.push(...result.issues);
        if (issues.length > 150) throw new Error("Snapshot is beyond the local pilot limit");
        if (result.isLast === true || (result.isLast === undefined && !result.nextPageToken)) return issues;
        cursor = result.nextPageToken;
        if (!cursor || seen.has(cursor)) break;
        seen.add(cursor);
      }
      throw new Error("Incomplete Jira search");
    }
  }
  const origin = "https://stsknvlv.atlassian.net";
  const client = new PortfolioReader(origin, email, token);
  // The whole "Steerdesk Delivery" space. If Confluence is unavailable, the Jira part still refreshes.
  const docsRequest = new ConfluenceReadAdapter(origin, email, token).spacePages(CONFLUENCE_SPACE.id)
    .then(rows => classifyPages(rows.map(row => ({
      id: row.id, title: row.title, parentId: row.parentId ?? null,
      body: row.body?.atlas_doc_format?.value ? markdown(JSON.parse(row.body.atlas_doc_format.value)).trim() : "",
    }))))
    .catch(() => null);
  const issues = await client.search();
  const candidates = issues.filter(issue => keys.includes(issue.key.split("-")[0]));
  if (!keys.every(key => candidates.some(issue => issue.key.startsWith(key + "-")))) throw new Error("A portfolio project is missing from the response");
  const northwind = candidates.filter(issue => issue.key.startsWith("NA-") && issue.key !== "NA-1");
  const worklogRequest = Promise.all(northwind.map(issue => client.worklogs(issue.key))).then(parts => parts.flat()).catch(() => null);
  const histories = new Map<string, RemoteChange[]>();
  for (let index = 0; index < candidates.length; index += 6) {
    const batch = candidates.slice(index, index + 6);
    await Promise.all(batch.map(async issue => { histories.set(issue.key, await client.changelog(issue.key)); }));
  }
  const [docs, worklogs] = await Promise.all([docsRequest, worklogRequest]);
  const procedure = docs?.find(doc => doc.id === PROCEDURE_PAGE_ID && doc.body);
  const billingGuide = procedure ? { title: procedure.title, description: procedure.body.slice(0, 4000) } : null;
  const snapshot = buildLiveSnapshot(issues, histories, new Date().toISOString());
  const invoice = snapshot.invoices.find(row => row[0] === "INV-2");
  const northwindBilling = worklogs && invoice ? checkNorthwindBilling(snapshot.evidence["NA-1"]?.description ?? "", worklogs, invoice[2]) : null;
  return { ...snapshot, billingGuide, docs, northwindBilling };
}
