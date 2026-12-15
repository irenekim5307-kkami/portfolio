import "server-only";
import { imageBucket, isUuid } from "@/lib/portfolio";
import { privateCacheControl } from "@/lib/supabase/config";
import { adminAccess, anonymousClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": privateCacheControl, "X-Content-Type-Options": "nosniff" };
const notFound = () => new Response(null, { status: 404, headers });

export async function servePortfolioImage(parts: string[], admin = false) {
  const [collection, id] = parts;
  const isProfile = collection === "profile" && parts.length === 1;
  const isEntry = collection === "entries" && parts.length === 2 && isUuid(id);
  if (!isProfile && !isEntry) return notFound();

  const access = admin ? await adminAccess() : null;
  const client = admin ? (access?.state === "admin" ? access.client : null) : anonymousClient();
  if (!client) return notFound();

  const entry = client.from("portfolio_entries").select("image_path").eq("id", id ?? "");
  const profile = client.from("portfolio_profile").select("image_path").eq("id", 1);
  const { data } = await (
    isEntry ? (admin ? entry : entry.eq("is_published", true)) : (admin ? profile : profile.eq("site_visible", true))
  ).maybeSingle();
  if (!data?.image_path) return notFound();

  const { data: file, error } = await client.storage.from(imageBucket).download(data.image_path);
  if (error || !file) return notFound();

  return new Response(file, { headers: { ...headers, "Content-Type": "image/webp" } });
}
