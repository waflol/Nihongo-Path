"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MONDAI_LABELS } from "./exam-sectioned";
import type { AttemptListItem, PracticeOverview, PracticeUnit } from "./exam-types";
import { AttemptList, card, empty, getJson, Pills, startSitting } from "./exam-hub-parts";

/**
 * Practice by part (NP-414): the four skills → the 問題 forms the chosen level
 * prints → drill-book units, plus a quick ten of a form (NP-413). Untimed.
 */

const SKILLS = [
  { key: "vocab", label: "Từ vựng" },
  { key: "grammar", label: "Ngữ pháp" },
  { key: "reading", label: "Đọc hiểu" },
  { key: "listening", label: "Nghe hiểu" },
  { key: "recent", label: "Đã luyện" },
] as const;
type Skill = (typeof SKILLS)[number]["key"];

/** The Vietnamese name of a 大問, without the Japanese shown beside it. */
const labelVi = (m: string) => (MONDAI_LABELS[m] ?? m).replace(/\s*\([^)]*[぀-ヿ一-鿿][^)]*\)$/, "");

export function ExamPracticeTree({ level, onError }: { level: string; onError: (message: string | null) => void }) {
  const [skill, setSkill] = useState<Skill>("vocab");
  const [loaded, setLoaded] = useState<{ level: string; data: PracticeOverview | null } | null>(null);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getJson<PracticeOverview>(`/api/exams/practice-overview?level=${level}`).then((data) => {
      if (!cancelled) setLoaded({ level, data });
    });
    return () => {
      cancelled = true;
    };
  }, [level]);

  async function start(key: string, url: string, body?: object) {
    setStarting(key);
    onError(null);
    const problem = await startSitting(url, body);
    if (problem) {
      onError(problem);
      setStarting(null);
    }
  }

  const current = loaded?.level === level ? loaded : null;
  const section = current?.data?.sections.find((s) => s.key === skill);

  return (
    <div>
      <Pills label="Kỹ năng" items={SKILLS} value={skill} onChange={setSkill} />

      {skill === "vocab" && (
        <Link
          href="/learn/vocab/exercises?mode=exam"
          className={`${card} mt-4 flex items-center justify-between gap-3 text-sm font-semibold text-[var(--foreground)] hover:border-[color-mix(in_srgb,var(--primary)_45%,var(--border))]`}
        >
          Luyện từ bộ thẻ Flashcard (từ đã học)
          <span aria-hidden="true" className="text-[var(--primary)]">
            →
          </span>
        </Link>
      )}

      {skill === "recent" ? (
        <Recent />
      ) : !current ? (
        <p className={empty}>Đang tải…</p>
      ) : !section ? (
        <p role="alert" className={empty}>
          Không tải được danh sách dạng bài.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {section.mondai.map((m) => (
            <section key={m.mondai} className={card}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[var(--foreground)]" lang="ja">
                    {m.nameJa}
                  </h3>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {labelVi(m.mondai)} · {m.available > 0 ? `${m.available} câu` : "chưa có câu"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={m.available === 0 || starting !== null}
                  onClick={() => void start(m.mondai, "/api/exams/practice/quick", { level, mondai: m.mondai })}
                  className="min-h-11 shrink-0 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {starting === m.mondai ? "Đang mở…" : "Luyện nhanh 10 câu"}
                </button>
              </div>
              <Books units={m.units} starting={starting} onOpen={(u) => void start(u.examId, `/api/exams/${u.examId}/start`)} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/** The drill-book units of one form, book by book. */
function Books({ units, starting, onOpen }: { units: PracticeUnit[]; starting: string | null; onOpen: (u: PracticeUnit) => void }) {
  const books = [...new Set(units.map((u) => u.bookTitle))];
  return books.map((book) => (
    <div key={book} className="mt-4">
      <p className="text-xs font-semibold text-[var(--muted-foreground)]">{book}</p>
      <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {units
          .filter((u) => u.bookTitle === book)
          .map((u) => {
            const p = u.progress;
            const open = p?.status === "in_progress";
            const note = !p ? `${u.questionCount} câu` : open ? `đang làm ${p.checked}/${p.total}` : `đúng ${p.score}/${p.total}`;
            const body = (
              <>
                <span className="block text-sm font-semibold text-[var(--foreground)]" lang="ja">
                  {u.unitTitle ?? `第${u.unitNo}回`}
                </span>
                <span className="block text-xs tabular-nums text-[var(--muted-foreground)]">{starting === u.examId ? "đang mở…" : note}</span>
              </>
            );
            const style = `block min-h-14 w-full rounded-xl border px-3 py-2 text-left hover:bg-[var(--layer-hover)] ${p ? "border-[color-mix(in_srgb,var(--primary)_55%,var(--border))]" : "border-[var(--border)]"}`;
            return (
              <li key={u.examId}>
                {open ? (
                  <Link href={`/learn/exams/${p.attemptId}`} className={style}>
                    {body}
                  </Link>
                ) : (
                  <button type="button" disabled={starting !== null} onClick={() => onOpen(u)} className={style}>
                    {body}
                  </button>
                )}
              </li>
            );
          })}
      </ul>
    </div>
  ));
}

function Recent() {
  const [attempts, setAttempts] = useState<AttemptListItem[] | null | undefined>(undefined);
  useEffect(() => {
    void getJson<AttemptListItem[]>("/api/exams/attempts?mode=practice").then(setAttempts);
  }, []);
  if (attempts === undefined) return <p className={empty}>Đang tải…</p>;
  if (!attempts) return <p role="alert" className={empty}>Không tải được lịch sử luyện tập.</p>;
  return <AttemptList attempts={attempts} none="Bạn chưa luyện bài nào." />;
}
