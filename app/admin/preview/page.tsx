import type { Metadata } from "next";
import { PortfolioView } from "@/components/portfolio-view";
import { loadPortfolio } from "@/lib/data";
import { requireAdminPage } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "관리자 미리보기" };

export default async function PreviewPage() {
  const client = await requireAdminPage();
  const { profile, entries, failed } = await loadPortfolio(client);

  return (
    <>
      <aside className="preview-bar" aria-label="관리자 미리보기">
        <div className="shell">
          <div>
            <strong>관리자 미리보기</strong>
            {profile && (
              <p>{profile.site_visible
                ? "‘공개 중’으로 표시된 기록을 방문자가 볼 수 있어요."
                : "사이트를 공개하면 ‘공개 예정’으로 표시된 기록을 방문자가 볼 수 있어요."}</p>
            )}
          </div>
          <a href="/admin" className="button button-secondary">편집으로 돌아가기</a>
        </div>
      </aside>
      {failed && <p className="shell form-result" data-ok="false" role="alert">일부 내용을 불러오지 못했어요. 새로고침해 주세요.</p>}
      {profile
        ? <PortfolioView profile={profile} entries={entries} preview />
        : <main className="shell admin-main"><p>미리 볼 소개가 아직 없어요.</p></main>}
    </>
  );
}
