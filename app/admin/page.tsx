import type { Metadata } from "next";
import { ActionFeedback, ActionForm } from "@/components/action-form";
import { EntriesEditor, ProfileEditor, VisibilityEditor } from "@/components/admin-editor";
import { loadPortfolio } from "@/lib/data";
import { categories } from "@/lib/portfolio";
import { requireAdminPage } from "@/lib/supabase/server";
import { signOut } from "./login/actions";

export const metadata: Metadata = { title: "포트폴리오 관리" };

export default async function AdminPage() {
  const client = await requireAdminPage();
  const { profile, entries, failed } = await loadPortfolio(client);

  return (
    <main className="shell admin-main">
      <header className="admin-header">
        <h1>포트폴리오 관리</h1>
        <ActionForm action={signOut} label="로그아웃" variant="secondary" />
      </header>
      {failed && <p className="form-result" data-ok="false" role="alert">일부 내용을 불러오지 못했어요. 새로고침해 주세요.</p>}
      {!profile ? (
        <div className="panel admin-panel">
          <p>{failed ? "소개를 불러오면 편집할 수 있어요." : "아직 초기 콘텐츠가 없어요. Supabase에 초기 콘텐츠 SQL을 적용해 주세요."}</p>
        </div>
      ) : (
        <ActionFeedback>
          <VisibilityEditor profile={profile} />
          <nav className="admin-nav" aria-label="편집 섹션">
            <a href="#edit-profile">소개</a>
            {categories.map(({ id, label }) => <a key={id} href={`#edit-${id}`}>{label}</a>)}
          </nav>
          <ProfileEditor profile={profile} />
          <EntriesEditor entries={entries} siteVisible={profile.site_visible} />
        </ActionFeedback>
      )}
    </main>
  );
}
