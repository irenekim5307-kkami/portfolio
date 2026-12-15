import { servePortfolioImage } from "@/lib/media";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ image: string[] }> }) {
  const { image } = await context.params;
  return servePortfolioImage(image, true);
}
