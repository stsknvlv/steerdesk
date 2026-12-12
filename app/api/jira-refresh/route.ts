import { refreshJira } from "../../../lib/live-jira";

export async function POST(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin && origin !== "http://" + host && origin !== "https://" + host)) {
    return Response.json({ error: "Cross-origin requests are disabled." }, { status: 403 });
  }
  const email = process.env.DELIVERYFLOW_JIRA_EMAIL;
  const token = process.env.DELIVERYFLOW_JIRA_TOKEN;
  if (process.env.DELIVERYFLOW_JIRA_REFRESH !== "local" || !email || !token) {
    return Response.json({ error: "Live Jira refresh is disabled. The local snapshot is still available." }, { status: 503 });
  }
  if (!/^((localhost|127\.0\.0\.1)|\[::1\])(:\d+)?$/.test(host ?? "")) {
    return Response.json({ error: "Live refresh is restricted to a local instance." }, { status: 403 });
  }
  try {
    return Response.json(await refreshJira(email, token), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Jira refresh did not complete. The previous snapshot is still available." }, { status: 502 });
  }
}
