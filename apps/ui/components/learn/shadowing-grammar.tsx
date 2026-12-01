"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShadowIcon } from "@/components/learn/shadowing-ui";
import { errorLines } from "@/components/learn/shadowing-types";

type Match = { id: string; label: string; meaning: string; level: string; matched: string; studied: boolean; draft?: boolean };
type Analysis = {
  blocks: { text: string; role: string; meaning: string }[];
  points: { pattern: string; meaning: string; explain: string; level?: string }[];
  spoken: { said: string; full: string; note: string }[];
};
type SentenceGrammar = { matches: Match[]; analysis: Analysis | null };

/** Colour and name of each kind of block in the sentence diagram. */
const ROLES: Record<string, { name: string; color: string }> = {
  topic: { name: "Chủ đề", color: "#a78bfa" },
  subject: { name: "Chủ ngữ", color: "#60a5fa" },
  object: { name: "Đối tượng", color: "#f472b6" },
  time: { name: "Thời gian", color: "#fbbf24" },
  place: { name: "Nơi chốn", color: "#34d399" },
  predicate: { name: "Vị ngữ", color: "#f87171" },
  modifier: { name: "Bổ nghĩa", color: "#22d3ee" },
  connector: { name: "Nối ý", color: "#fb923c" },
  filler: { name: "Từ đệm", color: "#94a3b8" },
  other: { name: "Khác", color: "#cbd5e1" },
};

const cache = new Map<string, SentenceGrammar>();

/** Show the reading brackets of a library label (`行[い]きます`) as plain text. */
const plain = (label: string) => label.replace(/\[[^\]]*\]/g, "");

/**
 * The "Ngữ pháp" tab for the sentence being studied: the points of the app's
 * grammar library found in it (with review status and "save to review"), and
 * on request an AI breakdown drawn as a colour-coded sentence diagram, with
 * the spoken forms of real speech spelled out.
 */
export function SentenceGrammarPanel({ lessonId, idx, sentence, onAnalyse }: { lessonId: string; idx: number; sentence: string; onAnalyse: () => void }) {
  const key = `${lessonId}:${idx}:${sentence}`;
  const url = `/api/shadowing/lessons/${lessonId}/grammar/${idx}`;
  const [, bump] = useState(0);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, "saving" | "done" | "error">>({});
  const data = cache.get(key);

  useEffect(() => {
    if (cache.has(key)) return;
    let alive = true;
    // Wait a moment: while the video plays the sentence changes every few seconds.
    const timer = setTimeout(() => {
      fetch(url, { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) throw new Error(String(res.status));
          cache.set(key, (await res.json()) as SentenceGrammar);
          if (alive) bump((n) => n + 1);
        })
        .catch(() => alive && setFailed({ key, message: "Không tải được ngữ pháp của câu này." }));
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [key, url]);

  const analyse = async () => {
    onAnalyse();
    setAsking(key);
    setFailed(null);
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
    if (res?.ok) {
      const { analysis } = (await res.json()) as { analysis: Analysis };
      cache.set(key, { matches: cache.get(key)?.matches ?? [], analysis });
    } else {
      const [message] = res ? await errorLines(res, "Chưa phân tích được") : ["Mất kết nối"];
      setFailed({ key, message });
    }
    setAsking((k) => (k === key ? null : k));
    bump((n) => n + 1);
  };

  const save = async (id: string) => {
    setSaved((s) => ({ ...s, [id]: "saving" }));
    const res = await fetch(`/api/flashcards/save-grammar/${id}`, { method: "POST" }).catch(() => null);
    setSaved((s) => ({ ...s, [id]: res?.ok ? "done" : "error" }));
  };

  const analysis = data?.analysis;
  const heading = "text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]";
  const card = "rounded-2xl border border-[var(--border)] p-3";

  return (
    <div className="max-h-[60vh] space-y-4 overflow-y-auto p-3 lg:h-[calc(100vh-13rem)] lg:max-h-none">
      {analysis && analysis.blocks.length > 0 ? (
        <section aria-label="Sơ đồ câu" className="space-y-2">
          <h3 className={heading}>Sơ đồ câu</h3>
          <ol className="flex flex-wrap items-stretch gap-1.5">
            {analysis.blocks.map((b, i) => {
              const role = ROLES[b.role] ?? ROLES.other;
              return (
                <li
                  key={i}
                  className="rounded-xl border-t-4 px-2.5 py-1.5"
                  style={{ borderTopColor: role.color, backgroundColor: `color-mix(in srgb, ${role.color} 12%, transparent)` }}
                >
                  <span lang="ja" className="block text-base font-bold text-[var(--foreground)]">{b.text}</span>
                  <span className="block text-[11px] text-[var(--foreground)] opacity-80">{b.meaning}</span>
                  <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wide" style={{ color: role.color }}>{role.name}</span>
                </li>
              );
            })}
          </ol>
        </section>
      ) : (
        <p lang="ja" className="text-base font-semibold leading-relaxed text-[var(--foreground)]">{sentence}</p>
      )}

      {!analysis && (
        <button
          type="button"
          disabled={asking === key}
          onClick={() => void analyse()}
          className="w-full rounded-2xl bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-[var(--primary-foreground)] shadow transition hover:opacity-90 disabled:opacity-60"
        >
          <ShadowIcon name="spark" className="mr-2 inline size-4 align-[-3px]" />
          {asking === key ? "AI đang phân tích câu…" : "Phân tích sâu câu này"}
        </button>
      )}
      {failed?.key === key && <p role="alert" className="text-sm text-red-500">{failed.message}</p>}

      {analysis && analysis.points.length > 0 && (
        <section className="space-y-2">
          <h3 className={heading}>Ngữ pháp trong câu</h3>
          {analysis.points.map((p, i) => (
            <article key={i} className={`${card} border-l-4 border-l-[var(--primary)]`}>
              <p className="flex items-baseline justify-between gap-2">
                <span lang="ja" className="text-base font-bold text-[var(--foreground)]">{p.pattern}</span>
                {p.level && <span className="rounded-full border border-[var(--border)] px-2 text-[10px] font-semibold text-[var(--muted-foreground)]">{p.level}</span>}
              </p>
              <p className="mt-0.5 text-sm font-medium text-[var(--primary)]">{p.meaning}</p>
              {p.explain && <p className="mt-1 text-sm leading-relaxed text-[var(--muted-foreground)]">{p.explain}</p>}
            </article>
          ))}
        </section>
      )}

      {analysis && analysis.spoken.length > 0 && (
        <section className="space-y-2">
          <h3 className={heading}>Người Nhật nói tắt</h3>
          {analysis.spoken.map((s, i) => (
            <article key={i} className={card}>
              <p lang="ja" className="text-base font-bold text-[var(--foreground)]">
                {s.said} <span className="text-[var(--muted-foreground)]">→</span> {s.full}
              </p>
              {s.note && <p className="mt-1 text-sm text-[var(--muted-foreground)]">{s.note}</p>}
            </article>
          ))}
        </section>
      )}

      {data && data.matches.length > 0 && (
        <section className="space-y-2">
          <h3 className={heading}>Trong kho ngữ pháp</h3>
          {data.matches.map((m) => (
            <article key={m.id} className={card}>
              <div className="flex items-start justify-between gap-2">
                {m.draft ? (
                  // A draft has no learner page yet.
                  <span lang="ja" className="text-sm font-bold text-[var(--foreground)]">{plain(m.label)}</span>
                ) : (
                  <Link href={`/learn/grammar/${m.id}`} target="_blank" lang="ja" className="text-sm font-bold text-[var(--foreground)] hover:text-[var(--primary)]">
                    {plain(m.label)} ↗
                  </Link>
                )}
                <span
                  title={m.draft ? "Chưa xuất bản — chỉ quản trị viên thấy" : undefined}
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    m.draft ? "bg-slate-500/20 text-[var(--muted-foreground)]" : m.studied ? "bg-emerald-500/15 text-emerald-500" : "bg-amber-500/15 text-amber-500"
                  }`}
                >
                  {m.draft ? "Nháp" : m.studied ? "Đã ôn" : "Chưa ôn"}
                </span>
              </div>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                {m.level ? `${m.level} · ` : ""}
                {m.meaning}
              </p>
              {!m.studied && !m.draft && (
                <button
                  type="button"
                  disabled={saved[m.id] === "saving" || saved[m.id] === "done"}
                  onClick={() => void save(m.id)}
                  className="mt-2 rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--foreground)] hover:border-[var(--primary)] disabled:opacity-60"
                >
                  {saved[m.id] === "done" ? "✓ Đã lưu vào thẻ của tôi" : saved[m.id] === "saving" ? "Đang lưu…" : saved[m.id] === "error" ? "Lưu lỗi — thử lại" : "+ Lưu để ôn"}
                </button>
              )}
            </article>
          ))}
        </section>
      )}

      {analysis && <p className="text-[11px] text-[var(--muted-foreground)]">Phần phân tích do AI tạo, có thể sai.</p>}
    </div>
  );
}
