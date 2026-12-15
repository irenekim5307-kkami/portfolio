"use client";

import { useRef, useState } from "react";

type SectionLink = { id: string; label: string };

export function PortfolioNav({ title, links }: { title: string; links: SectionLink[] }) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <header className="site-header">
      <div className="shell site-header-inner">
        <a className="site-brand" href="#top" onClick={() => setOpen(false)}>
          <span className="brand-mark" aria-hidden="true">✦</span>
          <span>{title}</span>
        </a>
        <nav
          className="site-nav"
          aria-label="포트폴리오 섹션"
          onKeyDown={(event) => {
            if (event.key === "Escape" && open) {
              setOpen(false);
              menuButton.current?.focus();
            }
          }}
        >
          <button
            ref={menuButton}
            className="menu-button"
            type="button"
            aria-expanded={open}
            aria-controls="section-links"
            onClick={() => setOpen(!open)}
          >
            <span className="menu-icon" aria-hidden="true" /> 메뉴
          </button>
          <ul id="section-links" className="site-nav-links" data-open={open}>
            {links.map(({ id, label }) => (
              <li key={id}>
                <a href={`#${id}`} onClick={() => {
                  if (open) document.getElementById(id)?.focus({ preventScroll: true });
                  setOpen(false);
                }}>{label}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
