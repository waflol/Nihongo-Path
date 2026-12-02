import { NewPerDay } from "@/components/learn/new-per-day";
import type { Metadata } from "next";
import { Suspense } from "react";
import { GrammarBrowser } from "@/components/learn/grammar-browser";
import { PillarNav } from "@/components/learn/pillar-nav";

export const metadata: Metadata = {
  title: "Ngữ pháp N5–N1",
  description: "Học ngữ pháp tiếng Nhật theo cấp độ, chủ đề, bối cảnh và giáo trình.",
  robots: { index: false, follow: true },
};

export default function GrammarPage() {
  return (
    <>
      <PillarNav pillar="grammar" />
      <NewPerDay pillar="grammar" />
      <Suspense fallback={<p className="py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
        <GrammarBrowser />
      </Suspense>
    </>
  );
}
