import "@board/shared/styles.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Q&Aボード (Next.js)" };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body data-app="next">{children}</body>
    </html>
  );
}
