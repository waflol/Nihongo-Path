"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { GrammarDetail, JaText, type GrammarDetailData } from "@/components/learn/grammar-detail";
import { SaveGrammarButton } from "@/components/learn/save-grammar-button";
import { NewPerDay } from "@/components/learn/new-per-day";
import { GrammarExplorer } from "@/components/learn/grammar-explorer";
import { browseQuery, parseBrowseState, type BrowseState, type GrammarIndexItem } from "@/lib/grammar-catalog";

/** Learner catalogue; the URL holds the position so back and sharing work. */
export function GrammarBrowser({ progress }: { progress?: ReactNode }) {
  const router = useRouter();
  const state = parseBrowseState(useSearchParams(), "search");
  const [items, setItems] = useState<GrammarIndexItem[] | null>(null);
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<GrammarDetailData | null>(null);
  const [detailError, setDetailError] = useState(false);

  useEffect(() => {
    if (!openId) return;
    const controller = new AbortController();
    fetch(`/api/grammar/${encodeURIComponent(openId)}`, { signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<GrammarDetailData>) : Promise.reject(new Error("request"))))
      .then(setDetail)
      .catch((err: Error) => {
        if (err.name !== "AbortError") setDetailError(true);
      });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenId(null);
    window.addEventListener("keydown", onKey);
    return () => {
      controller.abort();
      window.removeEventListener("keydown", onKey);
    };
  }, [openId]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/grammar/browse", { signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<GrammarIndexItem[]>) : Promise.reject(new Error("request"))))
      .then(setItems)
      .catch((err: Error) => {
        if (err.name !== "AbortError") setError(true);
      });
    return () => controller.abort();
  }, []);

  function change(next: BrowseState) {
    const url = `/learn/grammar${browseQuery(next, "search")}`;
    // Typing must not add a history entry per keystroke.
    if (next.q !== state.q) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      {progress && <div className="mb-4">{progress}</div>}

      {error && <p className="rounded-xl border border-red-300 p-4 text-sm text-red-600">Không tải được dữ liệu ngữ pháp.</p>}
      {!error && !items && <p className="py-12 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}
      {items && (
        <GrammarExplorer
          items={items}
          state={state}
          onChange={change}
          toolbar={<NewPerDay pillar="grammar" className="!m-0 !w-auto !max-w-none !p-0" />}
          renderRow={(item) => (
            <button type="button" onClick={() => { setDetail(null); setDetailError(false); setOpenId(item._id); }} className="flex w-full flex-col text-left gap-1 px-4 py-3 transition hover:bg-[var(--background)] sm:flex-row sm:items-baseline sm:gap-4">
              <span className="flex min-w-0 items-baseline gap-2 sm:w-1/2">
                <span className="shrink-0 rounded bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--primary)]">{item.level}</span>
                <span className="text-lg font-semibold leading-loose text-[var(--foreground)]"><JaText text={item.label} /></span>
              </span>
              <span className="text-sm text-[var(--muted-foreground)] sm:flex-1">{item.meaning}</span>
            </button>
          )}
        />
      )}
      {openId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setOpenId(null)} role="dialog" aria-modal="true" aria-label="Chi tiết ngữ pháp">
          <div className="flex h-full w-full max-w-3xl flex-col bg-[var(--background)] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3">
              <Link href={`/learn/grammar/${openId}`} className="text-sm text-[var(--primary)]">Mở trang riêng ↗</Link>
              <button type="button" onClick={() => setOpenId(null)} aria-label="Đóng" className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--foreground)] hover:bg-[var(--layer-hover)]">✕</button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {detail ? (
                <>
                  <GrammarDetail item={detail} />
                  <SaveGrammarButton grammarId={detail._id} />
                </>
              ) : (
                <p className="text-sm text-[var(--muted-foreground)]">{detailError ? "Không tải được nội dung." : "Đang tải…"}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
