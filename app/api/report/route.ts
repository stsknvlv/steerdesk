import { report } from "../../../lib/delivery";

export function GET() {
  return new Response(report(), { headers: {
    "Content-Type": "text/markdown; charset=utf-8",
    "Content-Disposition": 'attachment; filename="orbit-sprint-08.md"',
    "Cache-Control": "no-store",
  } });
}

export async function POST() {
  const started = performance.now();
  const markdown = report();
  return Response.json({ markdown, elapsedMs: performance.now() - started });
}
