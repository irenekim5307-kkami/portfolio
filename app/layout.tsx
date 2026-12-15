import type { Metadata } from "next";
import { siteTitle } from "@/lib/portfolio";
import "@fontsource/gaegu/700.css";
import "@fontsource/gowun-batang/700.css";
import "@fontsource/gowun-dodum/400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: siteTitle, template: `%s · ${siteTitle}` },
  description: "그림과 글, 활동을 모은 포트폴리오",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
