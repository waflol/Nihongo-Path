import type { Metadata } from "next";
import { PillarProgress } from "@/components/learn/pillar-progress";
import type { PillarId } from "@/components/learn/pillar-nav";

export const metadata: Metadata = {
  title: "Thống kê học tập",
  description: "Tiến độ ghi nhớ và hoạt động học của từ vựng, ngữ pháp và kanji.",
  robots: { index: false, follow: true },
};

const SECTIONS: { pillar: PillarId; ja: string; title: string }[] = [
  { pillar: "vocab", ja: "語彙", title: "Từ vựng" },
  { pillar: "grammar", ja: "文法", title: "Ngữ pháp" },
  { pillar: "kanji", ja: "漢字", title: "Kanji" },
];

export default function StatsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight text-[var(--foreground)]">Thống kê học tập</h1>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">Tiến độ ghi nhớ và hoạt động học theo từng phần.</p>
      {SECTIONS.map((s) => (
        <section key={s.pillar} className="mt-8">
          <h2 className="text-lg font-bold text-[var(--foreground)]">
            <span lang="ja" className="mr-2 text-[var(--primary)]">{s.ja}</span>
            {s.title}
          </h2>
          <PillarProgress pillar={s.pillar} className="max-w-none !px-0 !pt-3" />
        </section>
      ))}
    </main>
  );
}
