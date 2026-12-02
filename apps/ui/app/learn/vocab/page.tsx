import type { Metadata } from "next";
import { DecksConsole } from "@/components/learn/decks-console";
import { PillarHero } from "@/components/learn/pillar-hero";
import { PillarNav } from "@/components/learn/pillar-nav";
import { PillarProgress } from "@/components/learn/pillar-progress";

export const metadata: Metadata = {
  title: "Từ vựng — Bộ thẻ",
  description: "Quản lý bộ thẻ từ vựng cá nhân và bộ thẻ chung.",
  robots: { index: false, follow: true },
};

export default function VocabPage() {
  return (
    <>
      <PillarNav pillar="vocab" />
      <PillarHero
        kanji="語"
        color="#8b5cf6"
        eyebrow="語彙 · GOI"
        title="Từ vựng"
        desc="Bộ thẻ của bạn và bộ thẻ theo giáo trình, ôn bằng lịch FSRS."
        actions={[
          { href: "/learn/vocab/study", label: "Học mới →" },
          { href: "/learn/vocab/review", label: "Ôn tập" },
          { href: "/learn/vocab/exercises", label: "Bài tập" },
        ]}
      />
      <PillarProgress pillar="vocab" className="max-w-6xl" />
      <DecksConsole heading="h2" />
    </>
  );
}
