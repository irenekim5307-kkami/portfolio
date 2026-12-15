import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { adminAccess } from "@/lib/supabase/server";
import { signIn } from "./actions";

export const metadata: Metadata = { title: "관리자 로그인" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const [access, query] = await Promise.all([adminAccess(), searchParams]);
  if (access.state === "admin") redirect("/admin");

  return (
    <main className="login-page">
      <div className="panel login-panel">
        <span className="brand-mark" aria-hidden="true">✦</span>
        <h1>관리자 로그인</h1>
        {(query.denied === "1" || access.state === "forbidden") && (
          <p className="form-result" data-ok="false" role="alert">관리자로 등록된 계정으로 로그인해 주세요.</p>
        )}
        {access.state === "unconfigured" ? (
          <p>Supabase 연결을 설정하면 로그인할 수 있어요.</p>
        ) : (
          <ActionForm action={signIn} label="로그인">
            <label className="form-label">
              이메일
              <input type="email" name="email" autoComplete="username" required />
            </label>
            <label className="form-label">
              비밀번호
              <input type="password" name="password" autoComplete="current-password" required />
            </label>
          </ActionForm>
        )}
        <Link className="text-link" href="/" prefetch={false}>포트폴리오 홈</Link>
      </div>
    </main>
  );
}
