"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { deckPillar } from "@/components/learn/pillar-nav";
import { ShadowingDictation } from "@/components/learn/shadowing-dictation";
import { ShadowingModeTabs, type ShadowingMode } from "@/components/learn/shadowing-mode-tabs";
import { ShadowingPlayer } from "@/components/learn/shadowing-player";
import { ShadowingPracticeMode } from "@/components/learn/shadowing-practice";
import type { ShadowingSegment } from "@/components/learn/shadowing-types";

type Deck = { _id: string; title: string; shared?: boolean; systemKey?: string; pillar?: string };
type Card = { _id: string; front: string; examples?: { sentence: string; translation?: string }[] };

/** At most this many sentences — a lesson holds ≤ 400. */
const MAX_LINES = 200;

/**
 * "Câu ví dụ từ thẻ của tôi" (NP-703, plan-shadowing §4.3): the example
 * sentences of the learner's vocabulary decks as a generated `tts` lesson in
 * the same listen / practice players. Built in the browser; nothing is saved.
 */
export function ShadowingCardsLesson({ mode }: { mode: ShadowingMode }) {
  const [segments, setSegments] = useState<ShadowingSegment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const deckRes = await fetch("/api/flashcards/decks", { cache: "no-store" });
        if (!deckRes.ok) throw new Error("decks");
        const decks = (await deckRes.json()) as Deck[];
        const usable = (Array.isArray(decks) ? decks : []).filter((d) => d._id && deckPillar(d) === "vocab");
        const responses = await Promise.all(
          usable.slice(0, 8).map((d) => fetch(`/api/flashcards/decks/${d._id}/cards?limit=500`, { cache: "no-store" })),
        );
        const cards: Card[] = [];
        for (const response of responses) {
          if (!response.ok) continue;
          const list = (await response.json()) as Card[];
          if (Array.isArray(list)) cards.push(...list);
        }
        const seen = new Set<string>();
        const lines: ShadowingSegment[] = [];
        for (const card of cards) {
          for (const e of card.examples ?? []) {
            const text = e.sentence?.trim();
            if (!text || seen.has(text) || text.length > 300) continue;
            seen.add(text);
            lines.push({ idx: lines.length, text, ...(e.translation ? { translation: e.translation } : {}) });
          }
        }
        if (!cancelled) setSegments(lines.slice(0, MAX_LINES));
      } catch {
        if (!cancelled) setError("Không tải được câu ví dụ từ bộ thẻ.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error || (segments && segments.length === 0)) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <Link href="/learn/shadowing" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]">← Danh sách bài</Link>
        <p role={error ? "alert" : undefined} className="mt-8 rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
          {error ?? "Chưa có câu ví dụ. Hãy thêm ví dụ cho các thẻ từ vựng rồi quay lại."}
        </p>
      </main>
    );
  }
  if (!segments) return <p className="py-20 text-center text-sm text-[var(--muted-foreground)]">Đang tải câu ví dụ…</p>;

  const lesson = {
    _id: "cards",
    title: "Câu ví dụ từ thẻ của tôi",
    level: "Thẻ của tôi",
    tags: [],
    source: { kind: "tts" as const },
    segmentCount: segments.length,
    segments,
    progress: null,
  };
  const tabs = <ShadowingModeTabs base="/learn/shadowing/cards" mode={mode} />;
  if (mode === "dictation") return <ShadowingDictation lesson={lesson} tabs={tabs} />;
  return mode === "practice" ? (
    <ShadowingPracticeMode saveProgress={false} lesson={lesson} tabs={tabs} />
  ) : (
    <ShadowingPlayer saveProgress={false} lesson={lesson} intro={tabs} />
  );
}
