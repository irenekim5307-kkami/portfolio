import "server-only";
import type { Entry, Profile } from "@/lib/portfolio";
import type { PortfolioClient } from "@/lib/supabase/server";

export async function loadPortfolio(client: PortfolioClient, publicOnly = false) {
  const profileQuery = client.from("portfolio_profile").select("*").eq("id", 1);
  const { data: profile, error: profileError } = await (
    publicOnly ? profileQuery.eq("site_visible", true) : profileQuery
  ).maybeSingle();

  if (profileError) console.error("Portfolio profile lookup failed", profileError.code);
  if (!profile) return { profile: null, entries: [], failed: Boolean(profileError) } as const;

  let entriesQuery = client.from("portfolio_entries").select("*");
  if (publicOnly) entriesQuery = entriesQuery.eq("is_published", true);
  const { data: entries, error: entriesError } = await entriesQuery
    .order("created_at")
    .order("id");

  if (entriesError) console.error("Portfolio entries lookup failed", entriesError.code);
  return {
    profile: profile as Profile,
    entries: (entries ?? []) as Entry[],
    failed: Boolean(entriesError),
  };
}
