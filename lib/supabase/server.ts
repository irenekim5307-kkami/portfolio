import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Database } from "@/lib/portfolio";
import { supabaseConfig, uncachedFetch } from "./config";

export type PortfolioClient = SupabaseClient<Database>;

export function anonymousClient(): PortfolioClient | null {
  const config = supabaseConfig();
  if (!config) return null;
  return createClient<Database>(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: uncachedFetch },
  });
}

export async function authClient(): Promise<PortfolioClient | null> {
  const config = supabaseConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    global: { fetch: uncachedFetch },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components read cookies. The proxy refreshes them on the request.
        }
      },
    },
  });
}

export async function isRegisteredAdmin(client: PortfolioClient, userId: string) {
  const { data, error } = await client
    .from("portfolio_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) console.error("Portfolio admin lookup failed", error.code);
  return Boolean(data);
}

export async function adminAccess() {
  const client = await authClient();
  if (!client) return { state: "unconfigured" } as const;

  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return { state: "signed-out" } as const;
  if (!(await isRegisteredAdmin(client, data.user.id))) return { state: "forbidden" } as const;
  return { state: "admin", client } as const;
}

export async function requireAdminPage() {
  const access = await adminAccess();
  if (access.state === "admin") return access.client;
  redirect(access.state === "forbidden" ? "/admin/login?denied=1" : "/admin/login");
}
