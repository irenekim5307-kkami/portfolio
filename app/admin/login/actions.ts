"use server";

import { type PortfolioAction } from "@/lib/portfolio";
import { authClient, isRegisteredAdmin } from "@/lib/supabase/server";

const credentialsError = "이메일 또는 비밀번호를 확인해 주세요.";

export const signIn: PortfolioAction = async (form) => {
  const client = await authClient();
  if (!client) return { ok: false, message: "Supabase 연결 설정을 확인해 주세요." };

  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return { ok: false, message: credentialsError };
  }

  const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.user) return { ok: false, message: credentialsError };
  if (!(await isRegisteredAdmin(client, data.user.id))) {
    await client.auth.signOut({ scope: "local" });
    return { ok: false, message: credentialsError };
  }

  return { ok: true, message: "로그인했어요.", redirectTo: "/admin" };
};

export const signOut: PortfolioAction = async () => {
  const client = await authClient();
  const { error } = client ? await client.auth.signOut({ scope: "local" }) : { error: null };
  if (error) return { ok: false, message: "로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요." };
  return { ok: true, message: "로그아웃했어요.", redirectTo: "/admin/login" };
};
