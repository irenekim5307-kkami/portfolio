"use server";

import { revalidatePath } from "next/cache";
import { limits, isCategory, type ActionResult, type Entry, type PortfolioAction, type Profile } from "@/lib/portfolio";
import {
  adminMutation, complete, conflictMessage, entryId, failed, field, InputError, revision, saveError, textField,
} from "@/lib/mutations";
import { attachImage, encodeImage, readImage, removeImage, setImage } from "@/lib/images";

function entryFields(form: FormData, category: string) {
  if (!isCategory(category)) throw new InputError("기록의 섹션을 확인해 주세요.");

  const yearInput = field(form, "year");
  const year = yearInput ? Number(yearInput) : null;
  if (year !== null && (!/^\d{4}$/.test(yearInput) || year < limits.minYear || year > limits.maxYear)) {
    throw new InputError(`연도는 ${limits.minYear}년부터 ${limits.maxYear}년까지 입력해 주세요.`);
  }

  return {
    category,
    title: textField(form, "title", "제목", limits.title, true),
    description: textField(form, "description", "설명", limits.text) || null,
    year,
    award_name: category === "awards" ? textField(form, "award_name", "상 이름", limits.title) || null : null,
  };
}

export type ProfileFormState = {
  result: ActionResult;
  draft?: Pick<Profile, "site_title" | "headline" | "keyword" | "bio">;
} | null;

export async function saveProfile(_previous: ProfileFormState, form: FormData): Promise<ProfileFormState> {
  const result = await adminMutation(async (client) => {
    const { data, error } = await client
      .from("portfolio_profile")
      .update({
        site_title: textField(form, "site_title", "사이트 이름", limits.title, true),
        headline: textField(form, "headline", "한 줄 소개", limits.title, true),
        keyword: textField(form, "keyword", "키워드", limits.keyword, true),
        bio: textField(form, "bio", "소개 본문", limits.text),
      })
      .eq("id", 1)
      .eq("updated_at", revision(form))
      .select("id")
      .maybeSingle();

    if (error) return failed(saveError, error.code);
    return data ? complete("소개를 저장했어요.") : failed(conflictMessage);
  });

  if (result.ok) return { result };

  const original = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  return {
    result,
    draft: {
      site_title: original("site_title"),
      headline: original("headline"),
      keyword: original("keyword"),
      bio: original("bio"),
    },
  };
}

export const setSiteVisibility: PortfolioAction = async (form) => adminMutation(async (client) => {
  const visible = field(form, "site_visible") === "on";
  const { data, error } = await client
    .from("portfolio_profile")
    .update({ site_visible: visible })
    .eq("id", 1)
    .eq("updated_at", revision(form))
    .select("id")
    .maybeSingle();

  if (error) return failed(saveError, error.code);
  if (!data) return failed(conflictMessage);
  return complete(visible ? "포트폴리오를 공개했어요." : "포트폴리오를 비공개로 바꿨어요.");
});

export const createEntry: PortfolioAction = async (form) => adminMutation(async (client) => {
  const values = { id: entryId(form), ...entryFields(form, field(form, "category")) };
  const file = form.get("image");
  const photo = file instanceof File && file.size > 0
    ? { alt: textField(form, "image_alt", "대체 텍스트", limits.alt) || null, contents: await encodeImage(file) }
    : null;

  const { data: inserted, error } = await client.from("portfolio_entries")
    .insert(values).select("image_path, updated_at").single();
  let entry = inserted;
  if (error?.code === "23505") {
    // The same form may retry an insert whose response or photo upload failed.
    const { data, error: readError } = await client.from("portfolio_entries")
      .select("id, category, title, description, year, award_name, image_path, updated_at")
      .eq("id", values.id).maybeSingle();
    if (readError) return failed(saveError, readError.code);
    if (!data || !Object.entries(values).every(([key, value]) => data[key as keyof typeof data] === value)) {
      return failed("이 기록은 이미 저장됐어요. 저장된 기록을 열어 수정해 주세요.");
    }
    entry = data;
  } else if (error) {
    return failed(saveError, error.code);
  }
  if (!entry) return failed(saveError);
  if (!photo) return complete("기록을 추가했어요.");
  if (entry.image_path) return complete("사진이 이미 저장되어 있어요. 바꾸려면 저장된 기록을 열어 주세요.");

  try {
    const result = await attachImage(client, { entryId: values.id }, entry, photo.contents, photo.alt);
    if (result.ok) return complete("기록과 사진을 저장했어요.");
  } catch (error) {
    console.error("Portfolio entry image attachment failed", error instanceof Error ? error.name : "Unknown");
  }

  revalidatePath("/admin");
  return failed("기록은 저장됐어요. 같은 양식에서 다시 저장하면 사진 추가를 이어갈 수 있어요.");
});

export const saveEntry: PortfolioAction = async (form) => adminMutation(async (client) => {
  const { category, ...values } = entryFields(form, field(form, "category"));
  const id = entryId(form);
  const target = { entryId: id };
  const updatedAt = revision(form);
  const update = (photo: Partial<Pick<Entry, "image_path" | "image_alt">> = {}) => client
    .from("portfolio_entries").update({ ...values, ...photo })
    .eq("id", id)
    .eq("category", category)
    .eq("updated_at", updatedAt)
    .select("id")
    .maybeSingle();

  const file = form.get("image");
  const hasPhoto = file instanceof File && file.size > 0;
  const hasAlt = form.has("image_alt");
  let photoFields;
  if (hasPhoto || hasAlt) {
    const alt = textField(form, "image_alt", "대체 텍스트", limits.alt) || null;
    const { data: previous, error: readError } = await readImage(client, target);
    if (readError) return failed(saveError, readError.code);
    if (!previous || previous.updated_at !== updatedAt) return failed(conflictMessage);
    if (hasPhoto) {
      const result = await attachImage(client, target, previous, await encodeImage(file), alt, update);
      return result.ok ? complete("기록과 사진을 저장했어요.") : result;
    }
    if (previous.image_path) photoFields = { image_alt: alt };
  }

  const { data, error } = await update(photoFields);
  if (error) return failed(saveError, error.code);
  return data ? complete("기록을 수정했어요.") : failed(conflictMessage);
});

export const setEntryVisibility: PortfolioAction = async (form) => adminMutation(async (client) => {
  const published = field(form, "is_published") === "true";
  const { data, error } = await client
    .from("portfolio_entries")
    .update({ is_published: published })
    .eq("id", entryId(form))
    .eq("updated_at", revision(form))
    .select("id")
    .maybeSingle();

  if (error) return failed(saveError, error.code);
  if (!data) return failed(conflictMessage);
  return complete(published ? "기록을 공개 대상으로 설정했어요." : "기록을 비공개로 바꿨어요.");
});

export const deleteEntry: PortfolioAction = async (form) => adminMutation(async (client) => {
  const id = entryId(form);
  const updatedAt = revision(form);
  const { data, error } = await client
    .from("portfolio_entries")
    .delete()
    .eq("id", id)
    .eq("updated_at", updatedAt)
    .select("image_path")
    .maybeSingle();

  if (error) return failed("기록을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.", error.code);
  if (!data) return failed(conflictMessage);
  await removeImage(client, data.image_path);
  return complete("기록을 삭제했어요.");
});

export const saveImage: PortfolioAction = async (form) => adminMutation(async (client) => {
  const target = { entryId: form.has("id") ? entryId(form) : null };
  const updatedAt = revision(form);
  const alt = textField(form, "image_alt", "대체 텍스트", limits.alt) || null;
  const file = form.get("image");
  const { data: previous, error: readError } = await readImage(client, target);
  if (readError) return failed(saveError, readError.code);
  if (!previous || previous.updated_at !== updatedAt) return failed(conflictMessage);

  if (!(file instanceof File) || file.size === 0) {
    if (!previous.image_path) return failed("올릴 사진을 선택해 주세요.");
    const { data, error } = await setImage(client, target, updatedAt, {
      image_path: previous.image_path, image_alt: alt,
    });
    if (error) return failed(saveError, error.code);
    return data ? complete("대체 텍스트를 저장했어요.") : failed(conflictMessage);
  }

  const result = await attachImage(client, target, previous, await encodeImage(file), alt);
  return result.ok ? complete(result.message) : result;
});

export const deleteImage: PortfolioAction = async (form) => adminMutation(async (client) => {
  const target = { entryId: form.has("id") ? entryId(form) : null };
  const updatedAt = revision(form);
  const { data: previous, error: readError } = await readImage(client, target);
  if (readError) return failed(saveError, readError.code);
  if (!previous || previous.updated_at !== updatedAt) return failed(conflictMessage);
  if (!previous.image_path) return complete("사진이 삭제되었어요.");

  const { data, error } = await setImage(client, target, updatedAt, { image_path: null, image_alt: null });
  if (error) return failed("사진을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.", error.code);
  if (!data) return failed(conflictMessage);
  await removeImage(client, previous.image_path);
  return complete("사진을 삭제했어요.");
});
