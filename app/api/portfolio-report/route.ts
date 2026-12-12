import { portfolioReport, scopeFor } from "../../../lib/portfolio-logic";

export function GET(request: Request) {
  const scope = scopeFor(new URL(request.url).searchParams.get("project"));
  return new Response(portfolioReport(scope), { headers: {
    "Content-Type": "text/markdown; charset=utf-8",
    "Content-Disposition": 'attachment; filename="delivery-' + scope.toLowerCase() + '.md"',
    "Cache-Control": "no-store",
  } });
}
