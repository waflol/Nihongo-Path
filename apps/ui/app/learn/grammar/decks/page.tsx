import type { Metadata } from "next";
import { DecksConsole } from "@/components/learn/decks-console";
import { PillarNav } from "@/components/learn/pillar-nav";

export const metadata: Metadata = {
  title: "Ngữ pháp — Bộ thẻ",
  description: "Bộ thẻ ngữ pháp cá nhân và bộ thẻ chung.",
  robots: { index: false, follow: true },
};

export default function GrammarDecksPage() {
  return (
    <>
      <PillarNav pillar="grammar" />
      <DecksConsole heading="h2" pillar="grammar" />
    </>
  );
}
