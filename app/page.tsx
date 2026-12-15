import { PortfolioView } from "@/components/portfolio-view";
import { loadPortfolio } from "@/lib/data";
import { waitingMessage } from "@/lib/portfolio";
import { anonymousClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const client = anonymousClient();
  const portfolio = client && await loadPortfolio(client, true);

  if (!portfolio?.profile) {
    return (
      <main className="waiting-page">
        <div className="waiting-card">
          <span className="brand-mark" aria-hidden="true">✦</span>
          <h1>{waitingMessage}</h1>
        </div>
      </main>
    );
  }

  return <PortfolioView profile={portfolio.profile} entries={portfolio.entries} />;
}
