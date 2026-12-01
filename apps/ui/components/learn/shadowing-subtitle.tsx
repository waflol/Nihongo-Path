"use client";

import { useEffect, useState } from "react";
import { Furigana, SentenceFurigana } from "@/components/learn/furigana";
import { POS_LABEL, SURU_LABEL, type PartOfSpeech } from "@/components/learn/reading-fields";
import { speakJapaneseOnce } from "@/lib/japanese-speech";

/** One clickable piece of a sentence (API `shadowing/lessons/:id/chunks`). */
export type SubtitleChunk = { text: string; reading?: string; lemma?: string; kind: "word" | "particle" | "symbol" };

/** The lesson's sentences cut into words; `null` while loading or when unavailable (plain text is shown). */
export function useLessonChunks(lessonId: string | null): SubtitleChunk[][] | null {
  const [chunks, setChunks] = useState<SubtitleChunk[][] | null>(null);
  useEffect(() => {
    if (!lessonId) return;
    let alive = true;
    fetch(`/api/shadowing/lessons/${lessonId}/chunks`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { chunks?: SubtitleChunk[][] } | null) => alive && setChunks(data?.chunks ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [lessonId]);
  return chunks;
}

/** A Japanese sentence whose words are underlined and open the dictionary on click. */
export function SubtitleLine({
  text,
  reading,
  chunks,
  furigana,
  onPick,
}: {
  text: string;
  reading?: string;
  chunks?: SubtitleChunk[];
  furigana: boolean;
  onPick: (chunk: SubtitleChunk) => void;
}) {
  // Chunks of an older version of the sentence (edited since) are ignored.
  if (!chunks || chunks.map((c) => c.text).join("") !== text) {
    return furigana ? <SentenceFurigana key={text} text={text} reading={reading} /> : <>{text}</>;
  }
  return (
    <>
      {chunks.map((c, i) => {
        const body = furigana && c.reading ? <Furigana front={c.text} reading={c.reading} /> : c.text;
        if (c.kind === "symbol") return <span key={i}>{body}</span>;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onPick(c)}
            className={`mx-px cursor-pointer rounded-md border-b-2 px-0.5 transition hover:bg-white/15 ${
              c.kind === "particle" ? "border-white/20" : "border-emerald-400/80"
            }`}
          >
            {body}
          </button>
        );
      })}
    </>
  );
}

type Entry = { word: string; readings: string[]; means: string[]; parts: string[]; han: string; headword?: string };

const partLabel = (p: string) => (p === "noun-suru" ? SURU_LABEL : (POS_LABEL[p as PartOfSpeech] ?? p));

const entries = new Map<string, Entry | null>();

/** The dictionary card of a clicked word (Mazii through our API). */
export function WordCard({ chunk, onClose }: { chunk: SubtitleChunk; onClose: () => void }) {
  const query = (chunk.lemma ?? chunk.text).slice(0, 40);
  const [result, setResult] = useState<{ q: string; entry: Entry | null; error?: boolean } | null>(null);
  const loaded = result?.q === query ? result : entries.has(query) ? { q: query, entry: entries.get(query) ?? null } : null;

  useEffect(() => {
    if (entries.has(query)) return;
    let alive = true;
    fetch(`/api/shadowing/word?q=${encodeURIComponent(query)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const { entry } = (await res.json()) as { entry: Entry | null };
        entries.set(query, entry);
        if (alive) setResult({ q: query, entry });
      })
      .catch(() => alive && setResult({ q: query, entry: null, error: true }));
    return () => {
      alive = false;
    };
  }, [query]);

  // Esc closes the card and nothing else (the video also listens for Esc).
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const entry = loaded?.entry;
  const reading = entry?.readings[0];
  return (
    <div
      role="dialog"
      aria-label={`Tra từ ${query}`}
      className="fixed inset-x-3 bottom-3 z-50 flex max-h-[70vh] flex-col rounded-2xl border border-[var(--border)] bg-[var(--background-1)] shadow-2xl sm:inset-x-auto sm:bottom-auto sm:left-6 sm:top-24 sm:w-96"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] p-4">
        <div className="min-w-0">
          <p lang="ja" className="text-2xl font-bold text-[var(--foreground)]">
            {query}
            {reading && reading !== query && <span className="ml-2 text-sm font-normal text-[var(--muted-foreground)]">{reading}</span>}
          </p>
          {entry?.han && <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-amber-500">{entry.han}</p>}
          {entry && entry.parts.length > 0 && (
            <p className="mt-2 flex flex-wrap gap-1.5">
              {entry.parts.map((p) => (
                <span key={p} className="rounded-full border border-emerald-500/50 px-2 py-0.5 text-[11px] text-emerald-600">
                  {partLabel(p)}
                </span>
              ))}
            </p>
          )}
          {chunk.text !== query && <p className="mt-2 text-xs text-[var(--muted-foreground)]">Trong câu: <span lang="ja">{chunk.text}</span></p>}
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" aria-label="Nghe phát âm" className="size-9 rounded-full hover:bg-[var(--layer-hover)]" onClick={() => speakJapaneseOnce(reading ?? query, 0.9, () => undefined)}>
            🔊
          </button>
          <button type="button" aria-label="Đóng" className="size-9 rounded-full text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]" onClick={onClose}>
            ✕
          </button>
        </div>
      </div>
      <div className="overflow-y-auto p-4 text-sm">
        {!loaded && <p className="text-[var(--muted-foreground)]">Đang tra…</p>}
        {loaded && !entry && (
          <p className="text-[var(--muted-foreground)]">{"error" in loaded && loaded.error ? "Chưa tra được từ điển, thử lại sau." : "Không thấy từ này trong từ điển."}</p>
        )}
        {entry && (
          <ol className="space-y-2">
            {entry.means.map((m, i) => (
              <li key={i} className="flex gap-2 text-[var(--foreground)]">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--primary)_15%,transparent)] text-[11px] font-semibold text-[var(--primary)]">
                  {i + 1}
                </span>
                <span>{m}</span>
              </li>
            ))}
          </ol>
        )}
        <a
          href={`https://mazii.net/vi-VN/search/word/javi/${encodeURIComponent(query)}`}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-block text-xs text-[var(--primary)] hover:underline"
        >
          Xem thêm trên Mazii ↗
        </a>
      </div>
    </div>
  );
}
