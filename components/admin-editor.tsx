import {
  createEntry, deleteEntry, deleteImage, saveEntry, saveImage, setEntryVisibility, setSiteVisibility,
} from "@/app/admin/actions";
import {
  acceptedImageTypes, categories, entriesForCategory, imageUrl, limits, previewStatus, type Category, type Entry, type Profile,
} from "@/lib/portfolio";
import { ActionForm } from "./action-form";
import { PortfolioPhoto } from "./portfolio-view";
import { ProfileForm } from "./profile-form";

function EditVersion({ updatedAt, id }: { updatedAt: string; id?: string }) {
  return (
    <>
      <input type="hidden" name="updated_at" value={updatedAt} />
      {id && <input type="hidden" name="id" value={id} />}
    </>
  );
}

function ImageFields({ label, required = false, alt }: { label: string; required?: boolean; alt?: string | null }) {
  return (
    <>
      <label className="form-label">
        {label}
        <input name="image" type="file" accept={acceptedImageTypes.join(",")} required={required} />
        <span className="field-help">JPG, PNG, WebP · 최대 3MB</span>
      </label>
      <label className="form-label">
        사진 대체 텍스트
        <input name="image_alt" maxLength={limits.alt} defaultValue={alt ?? ""} placeholder="사진에 무엇이 보이는지 적어 주세요" />
      </label>
    </>
  );
}

interface ImageEditorProps {
  imagePath: string | null;
  imageAlt: string | null;
  updatedAt: string;
  id?: string;
  title: string;
}

function ImageThumbnail({ imagePath, imageAlt, updatedAt, id, title }: ImageEditorProps) {
  if (!imagePath) return null;
  return (
    <div className="admin-thumbnail">
      <PortfolioPhoto src={`${imageUrl(id, true)}?v=${encodeURIComponent(updatedAt)}`} alt={imageAlt ?? title} />
    </div>
  );
}

function ImageEditor(props: ImageEditorProps) {
  const { imagePath, imageAlt, updatedAt, id } = props;
  return (
    <div className="photo-editor">
      <h3>대표 사진</h3>
      <ImageThumbnail {...props} />
      <ActionForm action={saveImage} label={imagePath ? "사진 변경 저장" : "사진 올리기"} variant="secondary">
        <EditVersion updatedAt={updatedAt} id={id} />
        <ImageFields label={imagePath ? "교체할 사진" : "올릴 사진"} required={!imagePath} alt={imageAlt} />
      </ActionForm>
      {imagePath && (
        <ActionForm action={deleteImage} label="사진 삭제" variant="danger" announceSuccess>
          <EditVersion updatedAt={updatedAt} id={id} />
        </ActionForm>
      )}
    </div>
  );
}

export function VisibilityEditor({ profile }: { profile: Profile }) {
  return (
    <section className="panel admin-panel visibility-panel" aria-labelledby="visibility-heading">
      <div className="panel-heading">
        <h2 id="visibility-heading">사이트 공개 설정</h2>
        <span className="pill" data-private={!profile.site_visible}>
          {profile.site_visible ? "공개 중" : "비공개"}
        </span>
      </div>
      <p>공개하기 전에 미리보기에서 글과 사진에 학교명, 실명, 연락처나 상장 속 개인정보가 보이는지 확인해 주세요.</p>
      <a className="button button-secondary" href="/admin/preview">관리자 미리보기</a>
      <ActionForm action={setSiteVisibility} label="공개 설정 저장" className="visibility-form">
        <EditVersion updatedAt={profile.updated_at} />
        <label className="switch-label">
          <input type="checkbox" role="switch" name="site_visible" defaultChecked={profile.site_visible} />
          <span className="switch-track" aria-hidden="true" />
          <span>사이트 전체 공개</span>
          <span className="switch-state" aria-hidden="true">
            <span className="switch-off">꺼짐</span>
            <span className="switch-on">켜짐</span>
          </span>
        </label>
      </ActionForm>
    </section>
  );
}

export function ProfileEditor({ profile }: { profile: Profile }) {
  return (
    <section id="edit-profile" className="panel admin-panel" aria-labelledby="profile-heading">
      <h2 id="profile-heading">소개 편집</h2>
      <div className="profile-editor">
        <ProfileForm profile={profile} />
        <ImageEditor
          imagePath={profile.image_path} imageAlt={profile.image_alt}
          updatedAt={profile.updated_at} title={profile.site_title}
        />
      </div>
    </section>
  );
}

function EntryFields({ category, entry }: { category: Category; entry?: Entry }) {
  return (
    <>
      <input type="hidden" name="category" value={category} />
      <label className="form-label">
        제목
        <input name="title" maxLength={limits.title} defaultValue={entry?.title} required />
      </label>
      <div className="entry-fields-row">
        <label className="form-label">
          연도 <span className="field-help">(선택)</span>
          <input
            name="year" type="number" inputMode="numeric"
            min={limits.minYear} max={limits.maxYear} defaultValue={entry?.year ?? ""}
          />
        </label>
        {category === "awards" && (
          <label className="form-label">
            상 이름 <span className="field-help">(선택)</span>
            <input name="award_name" maxLength={limits.title} defaultValue={entry?.award_name ?? ""} />
          </label>
        )}
      </div>
      <label className="form-label">
        설명 <span className="field-help">(선택)</span>
        <textarea name="description" rows={4} maxLength={limits.text} defaultValue={entry?.description ?? ""} />
      </label>
    </>
  );
}

function EntryEditor({ entry, siteVisible }: { entry: Entry; siteVisible: boolean }) {
  return (
    <details className="admin-details">
      <summary>
        <span className="details-title">{entry.title}</span>
        <span className="pill" data-private={!entry.is_published}>
          {previewStatus(entry.is_published, siteVisible)}
        </span>
        <span className="summary-action">{entry.image_path ? "수정 · 사진 관리" : "수정 · 사진 추가"}</span>
      </summary>
      <div className="details-content">
        <ActionForm action={saveEntry} label="기록과 사진 저장">
          <EditVersion updatedAt={entry.updated_at} id={entry.id} />
          <div className="profile-editor">
            <div className="form-fields">
              <EntryFields category={entry.category} entry={entry} />
            </div>
            <div className="photo-editor">
              <h3>대표 사진</h3>
              <ImageThumbnail
                imagePath={entry.image_path} imageAlt={entry.image_alt}
                updatedAt={entry.updated_at} id={entry.id} title={entry.title}
              />
              <ImageFields label={entry.image_path ? "교체할 사진" : "사진 추가 (선택)"} alt={entry.image_alt} />
            </div>
          </div>
        </ActionForm>
        <div className="entry-actions">
          {entry.image_path && (
            <ActionForm action={deleteImage} label="사진 삭제" variant="danger" announceSuccess>
              <EditVersion updatedAt={entry.updated_at} id={entry.id} />
            </ActionForm>
          )}
          <ActionForm action={setEntryVisibility} label={entry.is_published ? "비공개로 전환" : "공개로 전환"} variant="secondary">
            <EditVersion updatedAt={entry.updated_at} id={entry.id} />
            <input type="hidden" name="is_published" value={String(!entry.is_published)} />
          </ActionForm>
          <details className="delete-confirm">
            <summary className="button button-danger">기록 삭제</summary>
            <p>‘{entry.title}’ 기록을 삭제할까요?</p>
            <ActionForm action={deleteEntry} label="삭제 확인" variant="danger" announceSuccess>
              <EditVersion updatedAt={entry.updated_at} id={entry.id} />
            </ActionForm>
          </details>
        </div>
      </div>
    </details>
  );
}

export function EntriesEditor({ entries, siteVisible }: { entries: readonly Entry[]; siteVisible: boolean }) {
  return categories.map(({ id, label, help }) => (
    <section key={id} id={`edit-${id}`} className="panel admin-panel entry-editor" aria-labelledby={`edit-${id}-heading`}>
      <h2 id={`edit-${id}-heading`}>{label}</h2>
      <p>{help}</p>
      {entriesForCategory(entries, id).map((entry) => (
        <EntryEditor key={entry.id} entry={entry} siteVisible={siteVisible} />
      ))}
      <details className="admin-details add-details">
        <summary>{label} 추가</summary>
        <div className="details-content">
          <ActionForm action={createEntry} label="새 기록 저장" newEntry>
            <EntryFields category={id} />
            <ImageFields label="사진 추가 (선택)" />
          </ActionForm>
        </div>
      </details>
    </section>
  ));
}
