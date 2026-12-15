"use client";

import { useActionState } from "react";
import { saveProfile } from "@/app/admin/actions";
import { limits, type Profile } from "@/lib/portfolio";
import { FormResult } from "./action-form";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(saveProfile, null, "/admin#edit-profile");
  const fields = state?.draft ?? profile;

  return (
    <form action={action} aria-busy={pending}>
      <div className="form-actions">
        <button className="button button-primary" type="submit" disabled={pending}>
          {pending ? "처리 중…" : "소개 저장"}
        </button>
        {state && <FormResult result={state.result} />}
      </div>
      <fieldset disabled={pending} className="form-fields">
        <input type="hidden" name="updated_at" value={profile.updated_at} />
        <label className="form-label">
          사이트 이름
          <input name="site_title" maxLength={limits.title} defaultValue={fields.site_title} required />
        </label>
        <div>
          <label className="form-label">
            한 줄 소개
            <input
              name="headline" maxLength={limits.title} defaultValue={fields.headline}
              aria-describedby="headline-help" required
            />
          </label>
          <p id="headline-help" className="field-help">새 문장은 ‘소개 저장’을 누르면 미리보기에 적용돼요.</p>
        </div>
        <label className="form-label">
          키워드
          <input name="keyword" maxLength={limits.keyword} defaultValue={fields.keyword} required />
        </label>
        <label className="form-label">
          소개 본문
          <textarea name="bio" rows={8} maxLength={limits.text} defaultValue={fields.bio} />
          <span className="field-help">빈 줄로 문단을 나눌 수 있어요.</span>
        </label>
      </fieldset>
    </form>
  );
}
