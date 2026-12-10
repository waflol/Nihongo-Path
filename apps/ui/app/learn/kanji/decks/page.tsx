import type { Metadata } from "next";
import { DecksConsole } from "@/components/learn/decks-console";
import { PillarNav } from "@/components/learn/pillar-nav";

export const metadata: Metadata = {
  title: "Kanji — Bộ thẻ",
  description: "Bộ thẻ kanji cá nhân và bộ thẻ chung.",
  robots: { index: false, follow: true },
};

export default function KanjiDecksPage() {
  return (
    <>
      <PillarNav pillar="kanji" />
      <DecksConsole heading="h2" pillar="kanji" />
    </>
  );
}
