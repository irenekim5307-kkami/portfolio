import "server-only";
import { revalidatePath } from "next/cache";
import { isUuid, type ActionResult } from "@/lib/portfolio";
import { adminAccess, type PortfolioClient } from "@/lib/supabase/server";

export const conflictMessage = "다른 곳에서 먼저 수정했어요. 새로고침한 뒤 다시 저장해 주세요.";
export const saveError = "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";

export class InputError extends Error {}

export function field(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function textField(form: FormData, name: string, label: string, limit: number, required = false) {
  const value = field(form, name);
  if (required && !value) throw new InputError(`${label}을(를) 입력해 주세요.`);
  if ([...value].length > limit) throw new InputError(`${label}은(는) ${limit}자까지 입력할 수 있어요.`);
  return value;
}

export function entryId(form: FormData) {
  const id = field(form, "id");
  if (!isUuid(id)) throw new InputError("기록을 찾을 수 없어요.");
  return id;
}

export function revision(form: FormData) {
  const value = field(form, "updated_at");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/.test(value)
      || !Number.isFinite(Date.parse(value))) {
    throw new InputError(conflictMessage);
  }
  return value;
}

export function complete(message: string): ActionResult {
  revalidatePath("/admin");
  return { ok: true, message };
}

export function failed(message: string, errorCode?: string): ActionResult {
  if (errorCode !== undefined) console.error("Portfolio mutation failed", errorCode);
  return { ok: false, message };
}

export async function adminMutation(run: (client: PortfolioClient) => Promise<ActionResult>): Promise<ActionResult> {
  try {
    const access = await adminAccess();
    if (access.state === "unconfigured") return failed("Supabase 연결 설정을 확인해 주세요.");
    if (access.state === "forbidden") return failed("관리자 계정으로만 저장할 수 있어요.");
    if (access.state === "signed-out") {
      return { ok: false, message: "로그인 시간이 끝났어요. 다시 로그인해 주세요.", loginRequired: true };
    }
    return await run(access.client);
  } catch (error) {
    if (error instanceof InputError) return failed(error.message);
    console.error("Unexpected portfolio mutation error", error instanceof Error ? error.name : "Unknown");
    return failed(saveError);
  }
}
