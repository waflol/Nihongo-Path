"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { groupByCategory } from "@/lib/deck-catalog";
import { Icon } from "@/components/learn/icons";
import { LevelBadge } from "@/components/learn/level-select";

interface CatalogDeck {
  _id: string;
  title: string;
  level?: string;
  category?: string;
  systemKey?: string;
  cardCount: number;
}

type Progress = Record<string, { new: number; due: number }>;

/**
 * Textbook lessons and industry packs, one collapsed group per book. A group's
 * new / due counts are fetched when it is first opened.
 */
export function DeckCatalog({ decks }: { decks: CatalogDeck[] }) {
  const books = decks.filter((d) => d.systemKey?.startsWith("book:"));
  const industries = decks.filter((d) => d.systemKey?.startsWith("industry:"));
  return (
    <>
      <CatalogSection title="Theo giáo trình" decks={books} />
      <CatalogSection title="Theo chuyên ngành" decks={industries} />
    </>
  );
}

function CatalogSection({ title, decks }: { title: string; decks: CatalogDeck[] }) {
  if (decks.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-[var(--foreground)]">{title}</h2>
      <div className="mt-3 space-y-3">
        {groupByCategory(decks).map(([category, list]) => (
          <CatalogGroup key={category} name={category} decks={list} />
        ))}
      </div>
    </section>
  );
}

function CatalogGroup({ name, decks }: { name: string; decks: CatalogDeck[] }) {
  const [progress, setProgress] = useState<Progress>({});
  const requested = useRef(false);

  async function loadProgress() {
    if (requested.current) return;
    requested.current = true;
    const ids = decks.map((d) => d._id).join(",");
    const res = await fetch(`/api/srs/decks-progress?deckIds=${encodeURIComponent(ids)}`, { cache: "no-store" }).catch(() => null);
    if (res?.ok) setProgress((await res.json().catch(() => ({}))) as Progress);
    else requested.current = false; // retried the next time the group is opened
  }

  const cards = decks.reduce((n, d) => n + d.cardCount, 0);
  return (
    <details
      className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)]"
      onToggle={(e) => {
        if (e.currentTarget.open) void loadProgress();
      }}
    >
      <summary className="cursor-pointer rounded-2xl px-5 py-4 text-base font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)]">
        {name}
        <span className="ml-2 text-xs font-normal text-[var(--muted-foreground)]">
          {decks.length} bộ · {cards} thẻ
        </span>
      </summary>
      <ul className="grid gap-2 border-t border-[var(--border)] p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1900px]:grid-cols-5">
        {decks.map((deck) => {
          const counts = progress[deck._id];
          // The group heading already names the book.
          const label = deck.title.replace(`${name} · `, "");
          return (
            <li key={deck._id} className="flex items-center gap-2 rounded-xl border border-[var(--border)] p-3">
              <Link href={`/learn/decks/${deck._id}`} className="min-w-0 grow hover:text-[var(--primary)]">
                <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--foreground)]">
                  <span className="truncate" title={label}>{label}</span>
                  {deck.level && <LevelBadge level={deck.level} />}
                </span>
                <span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">
                  {deck.cardCount} thẻ{counts ? ` · mới ${counts.new} · đến hạn ${counts.due}` : ""}
                </span>
              </Link>
              <Link
                href={`/learn/study?deck=${deck._id}`}
                title="Học"
                aria-label={`Học ${deck.title}`}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
              >
                <Icon name="play" />
              </Link>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
