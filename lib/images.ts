import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { imageBucket, maxUploadBytes, type ActionResult } from "@/lib/portfolio";
import { conflictMessage, failed, InputError, saveError } from "@/lib/mutations";
import type { PortfolioClient } from "@/lib/supabase/server";

type Target = { entryId: string } | { entryId: null };
type ImageFields = { image_path: string | null; image_alt: string | null };
type ImageRevision = { image_path: string | null; updated_at: string };

const maxPixels = 25_000_000;

export async function encodeImage(file: File) {
  if (file.size > maxUploadBytes) throw new InputError("사진은 3MB까지 올릴 수 있어요.");

  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: maxPixels });
    const { format, width, height } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) {
      throw new InputError("JPG, PNG, WebP 사진만 올릴 수 있어요.");
    }
    if (!width || !height || width * height > maxPixels) {
      throw new InputError("사진의 픽셀 수가 너무 많아요. 크기를 줄인 뒤 다시 올려 주세요.");
    }
    // Auto-orient before resizing. Sharp strips metadata by default.
    return await image
      .autoOrient()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError("사진을 읽을 수 없어요. 파일 형식과 크기를 확인해 주세요.");
  }
}

function newImagePath({ entryId }: Target) {
  return `${entryId ? `entries/${entryId}` : "profile"}/${randomUUID()}.webp`;
}

export function readImage(client: PortfolioClient, { entryId }: Target) {
  return entryId
    ? client.from("portfolio_entries").select("image_path, updated_at").eq("id", entryId).maybeSingle()
    : client.from("portfolio_profile").select("image_path, updated_at").eq("id", 1).maybeSingle();
}

export function setImage(client: PortfolioClient, { entryId }: Target, updatedAt: string, image: ImageFields) {
  return entryId
    ? client.from("portfolio_entries").update(image).eq("id", entryId).eq("updated_at", updatedAt).select("id").maybeSingle()
    : client.from("portfolio_profile").update(image).eq("id", 1).eq("updated_at", updatedAt).select("id").maybeSingle();
}

export async function removeImage(client: PortfolioClient, path: string | null) {
  if (!path) return;
  try {
    const { error } = await client.storage.from(imageBucket).remove([path]);
    if (error) console.error("Portfolio image cleanup failed", path, error.name);
  } catch (error) {
    console.error("Portfolio image cleanup failed", path, error instanceof Error ? error.name : "Unknown");
  }
}

async function checkFailedAttachment(
  client: PortfolioClient, target: Target, path: string, updatedAt: string, uncertain: boolean,
) {
  try {
    const { data, error } = await readImage(client, target);
    if (error) {
      console.error("Could not verify failed portfolio image attachment", path, error.code);
      return;
    }
    if (data?.image_path === path) return;

    // A transport failure can arrive before the original update commits.
    // If its revision still matches, preserve the upload for later cleanup.
    if (uncertain && data?.updated_at === updatedAt) {
      console.error("Portfolio image attachment outcome is uncertain", path);
      return;
    }
    await removeImage(client, path);
  } catch (error) {
    console.error("Could not verify failed portfolio image attachment", path, error instanceof Error ? error.name : "Unknown");
  }
}

export async function attachImage(
  client: PortfolioClient, target: Target, previous: ImageRevision, contents: Buffer, alt: string | null,
  commit: (image: ImageFields) => ReturnType<typeof setImage> =
    (image) => setImage(client, target, previous.updated_at, image),
): Promise<ActionResult> {
  const path = newImagePath(target);
  const { error: uploadError } = await client.storage.from(imageBucket).upload(path, contents, {
    contentType: "image/webp",
    cacheControl: "0",
    upsert: false,
  });
  if (uploadError) return failed("사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.", uploadError.name);

  let update;
  try {
    update = await commit({ image_path: path, image_alt: alt });
  } catch (error) {
    await checkFailedAttachment(client, target, path, previous.updated_at, true);
    throw error;
  }

  if (update.error || !update.data) {
    const uncertain = Boolean(update.error) && (update.status === 0 || update.status >= 500);
    await checkFailedAttachment(client, target, path, previous.updated_at, uncertain);
    return update.error ? failed(saveError, update.error.code) : failed(conflictMessage);
  }

  await removeImage(client, previous.image_path);
  return { ok: true, message: "사진을 저장했어요." };
}
