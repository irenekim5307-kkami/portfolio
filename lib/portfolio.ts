export const categories = [
  { id: "awards", label: "수상 경력", icon: "✦", help: "대회 이름, 참가 연도, 받은 상을 적어 주세요." },
  { id: "certificates", label: "자격증", icon: "◇", help: "자격증 이름을 적어 주세요. 취득 연도는 알고 있다면 추가해 주세요." },
  { id: "interests", label: "관심사·취미", icon: "♡", help: "좋아하는 활동과 그 활동을 즐기는 이유를 적어 주세요." },
  { id: "skills", label: "보유 기술", icon: "✧", help: "할 수 있는 기술을 적고, 사용해 본 경험이 있다면 덧붙여 주세요." },
  { id: "volunteering", label: "봉사 활동", icon: "✿", help: "언제, 어떤 활동을 했고 무엇을 느꼈는지 적어 주세요." },
  { id: "clubs", label: "동아리 활동", icon: "◎", help: "동아리 이름과 내가 맡은 역할이나 해 본 일을 적어 주세요." },
  { id: "works", label: "작품", icon: "▧", help: "작품 이름, 만든 이유, 사용한 도구를 적고 사진을 붙여 보세요." },
] as const;

export type Category = (typeof categories)[number]["id"];

export interface Profile {
  id: number;
  site_title: string;
  headline: string;
  keyword: string;
  bio: string;
  image_path: string | null;
  image_alt: string | null;
  site_visible: boolean;
  updated_at: string;
}

export interface Entry {
  id: string;
  category: Category;
  title: string;
  description: string | null;
  year: number | null;
  award_name: string | null;
  image_path: string | null;
  image_alt: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export type Database = {
  public: {
    Tables: {
      portfolio_profile: {
        Row: { [Key in keyof Profile]: Profile[Key] };
        Insert: Partial<Profile> & Pick<Profile, "id" | "site_title" | "headline" | "keyword" | "bio">;
        Update: Partial<Omit<Profile, "id" | "updated_at">>;
        Relationships: [];
      };
      portfolio_entries: {
        Row: { [Key in keyof Entry]: Entry[Key] };
        Insert: Partial<Entry> & Pick<Entry, "category" | "title">;
        Update: Partial<Omit<Entry, "id" | "category" | "created_at" | "updated_at">>;
        Relationships: [];
      };
      portfolio_admins: {
        Row: { user_id: string };
        Insert: { user_id: string };
        Update: { user_id?: string };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

export const siteTitle = "나의 포트폴리오";
export const waitingMessage = "포트폴리오를 준비하고 있어요.";
export const imageBucket = "portfolio-images";
export const maxUploadBytes = 3 * 1024 * 1024;
export const acceptedImageTypes = ["image/jpeg", "image/png", "image/webp"];
export const limits = {
  title: 80,
  text: 2000,
  keyword: 40,
  alt: 200,
  minYear: 1900,
  maxYear: 2100,
};

export function isCategory(value: string): value is Category {
  return categories.some(({ id }) => id === value);
}

export function entriesForCategory(entries: readonly Entry[], category: Category) {
  const matches = entries.filter((entry) => entry.category === category);
  if (category === "awards") {
    matches.sort((first, second) => (second.year ?? 0) - (first.year ?? 0));
  }
  return matches;
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
}

export function imageUrl(entryId?: string, admin = false) {
  const location = entryId ? `entries/${entryId}` : "profile";
  return `${admin ? "/admin" : ""}/media/${location}`;
}

export function previewStatus(published: boolean, siteVisible: boolean) {
  if (!published) return "비공개";
  return siteVisible ? "공개 중" : "공개 예정";
}

export type ActionResult =
  | { ok: true; message: string; redirectTo?: string }
  | { ok: false; message: string; loginRequired?: boolean };

export type PortfolioAction = (form: FormData) => Promise<ActionResult>;
