import Image from "next/image";
import {
  categories,
  entriesForCategory,
  imageUrl,
  previewStatus,
  type Category,
  type Entry,
  type Profile,
} from "@/lib/portfolio";
import { PortfolioNav } from "./portfolio-nav";

const sectionStickers: Partial<Record<Category | "about", string>> = {
  about: "/decorations/portfolio-planet.webp",
  awards: "/decorations/portfolio-stars.webp",
  interests: "/decorations/portfolio-kitten.webp",
};

export function PortfolioPhoto({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  // The application route checks access on each request and serves a resized WebP.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" />;
}

function EntryCard({ entry, preview, siteVisible }: { entry: Entry; preview: boolean; siteVisible: boolean }) {
  return (
    <article className="entry-card">
      {entry.image_path && (
        <div className="entry-photo">
          <PortfolioPhoto src={imageUrl(entry.id, preview)} alt={entry.image_alt ?? entry.title} />
        </div>
      )}
      <div className="entry-content">
        {(entry.year || entry.award_name || preview) && (
          <div className="entry-meta">
            {entry.year && <span className="entry-year">{entry.year}년</span>}
            {entry.award_name && <span className="pill award-pill">{entry.award_name}</span>}
            {preview && (
              <span className="pill" data-private={!entry.is_published}>
                {previewStatus(entry.is_published, siteVisible)}
              </span>
            )}
          </div>
        )}
        <h3>{entry.title}</h3>
        {entry.description && <p>{entry.description}</p>}
      </div>
    </article>
  );
}

function PortfolioSectionHeading({ section, icon, label }: { section: Category | "about"; icon: string; label: string }) {
  const sticker = sectionStickers[section];

  return (
    <div className="section-heading-row">
      <h2 id={`${section}-heading`} className="section-heading">
        <span className="section-icon" aria-hidden="true">{icon}</span> {label}
      </h2>
      {sticker && <Image className="section-sticker" src={sticker} alt="" width={240} height={240} unoptimized />}
    </div>
  );
}

export function PortfolioView({
  profile, entries, preview = false,
}: { profile: Profile; entries: readonly Entry[]; preview?: boolean }) {
  const sections = categories
    .map((category) => ({ ...category, items: entriesForCategory(entries, category.id) }))
    .filter(({ id, items }) => id === "works" || items.length > 0);

  const paragraphs = profile.bio.trim().split(/\r?\n\s*\r?\n/).filter(Boolean);
  const links = [
    ...(paragraphs.length ? [{ id: "about", label: "나를 소개해요" }] : []),
    ...sections.map(({ id, label }) => ({ id, label })),
  ];

  return (
    <>
      <a className="skip-link" href="#main">본문으로 이동</a>
      <PortfolioNav title={profile.site_title} links={links} />
      <main className="shell portfolio-main" id="main" tabIndex={-1}>
        <section id="top" className="hero" aria-labelledby="headline">
          <div className="hero-content">
            <span className="pill hero-keyword"><span aria-hidden="true">✦</span> {profile.keyword}</span>
            <h1 id="headline">{profile.headline}</h1>
          </div>
          {profile.image_path && (
            <figure className="hero-portrait">
              <div className="hero-photo">
                <div className="hero-photo-image">
                  <PortfolioPhoto src={imageUrl(undefined, preview)} alt={profile.image_alt ?? profile.site_title} eager />
                </div>
                <Image className="hero-decoration hero-decoration-treats" src="/decorations/kkami-treats.webp" alt="" width={240} height={240} unoptimized />
                <Image className="hero-decoration hero-decoration-bone" src="/decorations/kkami-bone.webp" alt="" width={240} height={240} unoptimized />
                <Image className="hero-decoration hero-decoration-plush" src="/decorations/kkami-plush.webp" alt="" width={240} height={240} unoptimized />
              </div>
              <figcaption className="hero-photo-caption">
                <span className="hero-photo-arrow" aria-hidden="true" />
                <span className="hero-photo-label">까미</span>
              </figcaption>
            </figure>
          )}
        </section>
        {paragraphs.length > 0 && (
          <section id="about" tabIndex={-1} className="portfolio-section" aria-labelledby="about-heading">
            <PortfolioSectionHeading section="about" icon="❋" label="나를 소개해요" />
            <div className="bio-card">
              {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            </div>
          </section>
        )}
        {sections.map(({ id, label, icon, items }) => (
          <section id={id} tabIndex={-1} className="portfolio-section" aria-labelledby={`${id}-heading`} key={id}>
            <PortfolioSectionHeading section={id} icon={icon} label={label} />
            {items.length > 0 ? (
              <div className="entry-grid">
                {items.map((entry) => (
                  <EntryCard key={entry.id} entry={entry} preview={preview} siteVisible={profile.site_visible} />
                ))}
              </div>
            ) : (
              <div className="entry-card entry-content">
                <p>미술 작품을 준비하고 있어요.</p>
              </div>
            )}
          </section>
        ))}
      </main>
      <footer className="site-footer shell">
        <p className="site-footer-label"><span aria-hidden="true">✦</span> {profile.site_title}</p>
      </footer>
    </>
  );
}
