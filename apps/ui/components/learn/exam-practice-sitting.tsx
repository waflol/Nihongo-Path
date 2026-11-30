"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { groupQuestions, mondaiLabel, PassageView, QuestionCard } from "./exam-sectioned";
import type { ExamPayload, Verdict } from "./exam-types";

/**
 * A practice sitting (NP-413): every question on one page, each checked and
 * locked on its own — the server reveals an answer only for a checked question.
 * No clock; "Kết thúc" closes the sitting, then the wrong ones can be redone.
 */
export function PracticeSitting({
  payload,
  busy,
  error,
  onFinish,
  onReload,
}: {
  payload: ExamPayload;
  busy: boolean;
  error: string | null;
  onFinish: () => void;
  onReload: () => void;
}) {
  const open = payload.status === "in_progress";
  const [local, setLocal] = useState<Record<string, Verdict>>({});
  const verdicts = useMemo(() => ({ ...local, ...payload.checked }), [local, payload.checked]);
  /** Picked but not yet checked: ★ questions are arranged first, then checked by button. */
  const [picks, setPicks] = useState<Record<string, number | null>>({});
  const [checking, setChecking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const numberOf = useMemo(() => new Map(payload.questions.map((q, i) => [q.qid, i + 1])), [payload.questions]);
  const stimuli = useMemo(() => new Map((payload.stimuli ?? []).map((s) => [s.id, s])), [payload.stimuli]);
  const groups = useMemo(() => groupQuestions(payload.questions, numberOf), [payload.questions, numberOf]);

  const total = payload.questions.length;
  const done = Object.keys(verdicts).length;
  const right = Object.values(verdicts).filter((v) => v.correct).length;
  const wrong = done - right;

  async function check(qid: string, answer: number) {
    if (checking) return;
    setChecking(qid);
    setProblem(null);
    setPicks((p) => ({ ...p, [qid]: answer }));
    const res = await fetch(`/api/exams/attempts/${payload.attemptId}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qid, answer }),
    }).catch(() => null);
    setChecking(null);
    if (!res?.ok) {
      const data = (await res?.json().catch(() => null)) as { message?: string } | null | undefined;
      setProblem(data?.message ? `Lỗi: ${data.message}` : "Chưa chấm được câu này, thử lại");
      // It may have been finished elsewhere.
      onReload();
      return;
    }
    const verdict = (await res.json()) as Verdict;
    setLocal((v) => ({ ...v, [qid]: verdict }));
  }

  async function again(retryWrong: boolean) {
    setProblem(null);
    const res = await fetch(`/api/exams/${payload.examId}/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(retryWrong ? { retryWrongFromAttemptId: payload.attemptId } : {}),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { attemptId?: string; message?: string } | null | undefined;
    if (res?.ok && data?.attemptId) window.location.href = `/learn/exams/${data.attemptId}`;
    else setProblem(data?.message ? `Lỗi: ${data.message}` : "Không mở được lượt mới");
  }

  const back = `/learn/exams?mode=practice${payload.exam.level ? `&level=${payload.exam.level}` : ""}`;
  const secondary =
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)]";
  const primary =
    "inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:opacity-60";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-8 sm:px-6">
      <Link href={back} className="text-sm font-medium text-[var(--primary)] hover:underline">
        ← Luyện tập theo phần
      </Link>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="min-w-0 text-lg font-semibold tracking-tight text-[var(--foreground)] sm:text-xl">{payload.exam.title}</h1>
        <p className="text-sm tabular-nums text-[var(--muted-foreground)]">
          Đã chấm {done}/{total} · đúng {right} · sai {wrong}
        </p>
      </div>

      {(error || problem) && (
        <p role="alert" className="mt-3 rounded-lg bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
          {problem ?? error}
        </p>
      )}

      {!open && (
        <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4 sm:p-5">
          <p className="text-base font-semibold text-[var(--foreground)]">
            Kết thúc: đúng {right}/{total} câu{done < total ? ` · ${total - done} câu chưa chấm` : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {wrong > 0 && (
              <button type="button" className={primary} onClick={() => void again(true)}>
                Làm lại {wrong} câu sai
              </button>
            )}
            <button type="button" className={secondary} onClick={() => void again(false)}>
              Luyện lại cả bài
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 space-y-6">
        {groups.map((g) => {
          const stim = g.stimulusId ? stimuli.get(g.stimulusId) : undefined;
          const instruction = g.items[0].q.sub;
          const cards = (
            <div className="space-y-3">
              {g.items.map(({ q, no }) => {
                const verdict = verdicts[q.qid];
                const picked = verdict ? verdict.given : picks[q.qid];
                const arrange = q.mondai === "star-order";
                return (
                  <QuestionCard
                    key={q.qid}
                    q={q}
                    no={no}
                    picked={picked}
                    verdict={verdict}
                    disabled={!open || checking === q.qid}
                    onPick={(idx) => {
                      if (!open) return;
                      if (arrange) setPicks((p) => ({ ...p, [q.qid]: idx }));
                      else if (idx !== null) void check(q.qid, idx);
                    }}
                    footer={
                      open && arrange && !verdict ? (
                        <button
                          type="button"
                          className={`${primary} mt-3`}
                          disabled={picked === null || picked === undefined || !!checking}
                          onClick={() => void check(q.qid, picked!)}
                        >
                          Chấm câu này
                        </button>
                      ) : null
                    }
                  />
                );
              })}
            </div>
          );
          return (
            <section key={g.key} aria-label={mondaiLabel(g.mondai)}>
              <div className="rounded-2xl border border-[var(--foreground)]/70 px-4 py-3 text-sm font-semibold text-[var(--foreground)]" lang="ja">
                <span lang="vi" className="mr-2 text-xs font-medium text-[var(--muted-foreground)]">
                  {mondaiLabel(g.mondai)}
                </span>
                {instruction ?? ""}
              </div>
              {stim ? (
                <div className="mt-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4">
                  <details open className="mb-3 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4 lg:sticky lg:top-4 lg:mb-0 lg:max-h-[calc(100svh-2rem)] lg:overflow-y-auto">
                    <summary className="cursor-pointer text-sm font-semibold text-[var(--muted-foreground)] lg:hidden">
                      Bài đọc / đoạn nghe (chạm để thu gọn)
                    </summary>
                    <div className="mt-2 lg:mt-0">
                      <PassageView s={stim} />
                    </div>
                  </details>
                  {cards}
                </div>
              ) : (
                <div className="mt-3">{cards}</div>
              )}
            </section>
          );
        })}
      </div>

      {open && (
        <div className="mt-6 flex justify-end">
          <button type="button" className={`${primary} w-full sm:w-auto`} disabled={busy || !!checking} onClick={onFinish}>
            {busy ? "Đang kết thúc…" : "Kết thúc bài luyện"}
          </button>
        </div>
      )}
    </div>
  );
}
