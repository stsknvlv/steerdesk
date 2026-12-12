import Workspace from "./workspace";
import PortfolioView from "./portfolio-view";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  const { demo } = await searchParams;
  if (demo === "orbit") {
    return <Workspace engine={process.env.DELIVERYFLOW_ASSISTANT === "openai" ? "OpenAI · synthetic data" : "Local demo engine"} />;
  }
  return <PortfolioView />;
}
