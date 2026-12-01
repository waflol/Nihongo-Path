"use client";

import { useState } from "react";
import { ShadowIcon, type ShadowIconName } from "@/components/learn/shadowing-ui";

/*
 * The guidance around speaking practice (documented in /admin/ui-kit, group
 * "Shadowing"): the 5-step coach and the sentence navigator. No fetching.
 */

export type PracticeShow = { hideText: boolean; reading: boolean; translation: boolean };

/** One way to work the current sentence, from only listening to recording yourself. A hint, never enforced. */
export const PRACTICE_STEPS: { label: string; short: string; icon: ShadowIconName; tip: string; todo: string; show: PracticeShow }[] = [
  {
    label: "Nghe đoán",
    short: "Nghe",
    icon: "headphones",
    tip: "Chưa nhìn chữ, nghe và đoán câu nói gì.",
    todo: "Bấm “Nghe mẫu” 2–3 lần.",
    show: { hideText: true, reading: false, translation: false },
  },
  {
    label: "Xem nghĩa",
    short: "Hiểu",
    icon: "search",
    tip: "Mở chữ, cách đọc và bản dịch.",
    todo: "Để ý chỗ lúc nãy bạn nghe chưa ra.",
    show: { hideText: false, reading: true, translation: true },
  },
  {
    label: "Đọc cùng",
    short: "Đọc",
    icon: "play",
    tip: "Nhìn chữ, đọc cùng lúc với người nói.",
    todo: "Bắt chước nhịp và giọng lên xuống.",
    show: { hideText: false, reading: false, translation: false },
  },
  {
    label: "Nói đuổi",
    short: "Đuổi",
    icon: "loop",
    tip: "Giấu chữ, nói theo chậm hơn người nói nửa nhịp.",
    todo: "Đây chính là shadowing.",
    show: { hideText: true, reading: false, translation: false },
  },
  {
    label: "Ghi âm so sánh",
    short: "Ghi âm",
    icon: "mic",
    tip: "Thu giọng bạn rồi nghe lại cạnh câu mẫu.",
    todo: "Bấm “Ghi âm”, đọc xong bấm dừng.",
    show: { hideText: true, reading: false, translation: false },
  },
];

/**
 * The 5 steps as a path: a column with explanations on wide screens, five
 * small tiles on a phone. `step === null` means the learner has not picked one.
 */
export function PracticeCoach({ step, onStep, onNextSentence }: { step: number | null; onStep: (step: number) => void; onNextSentence: () => void }) {
  const current = step === null ? null : PRACTICE_STEPS[step];
  const lastStep = step === PRACTICE_STEPS.length - 1;
  return (
    <section aria-label="Lộ trình luyện một câu" className="rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-4">
      <h2 className="text-sm font-bold text-[var(--foreground)]">Luyện một câu qua 5 bước</h2>
      <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">Mỗi bước tự ẩn hoặc hiện chữ cho bạn. Không bắt buộc làm theo.</p>

      <ol className="mt-3 grid grid-cols-5 gap-1 lg:grid-cols-1">
        {PRACTICE_STEPS.map((s, i) => {
          const on = step === i;
          const passed = step !== null && i < step;
          return (
            <li key={s.label}>
              <button
                type="button"
                aria-current={on ? "step" : undefined}
                onClick={() => onStep(i)}
                className={`flex w-full flex-col items-center gap-1 rounded-2xl border p-2 text-center transition lg:flex-row lg:items-start lg:gap-3 lg:text-left ${
                  on
                    ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_14%,transparent)]"
                    : "border-transparent hover:bg-[var(--layer-hover)]"
                }`}
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    on
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : passed
                        ? "bg-emerald-500/15 text-emerald-500"
                        : "bg-[var(--layer-hover)] text-[var(--muted-foreground)]"
                  }`}
                >
                  {passed ? "✓" : i + 1}
                </span>
                <span className="min-w-0">
                  <span className={`block text-[11px] font-semibold lg:text-sm ${on ? "text-[var(--primary)]" : "text-[var(--foreground)]"}`}>
                    <span className="lg:hidden">{s.short}</span>
                    <span className="hidden lg:inline">{s.label}</span>
                  </span>
                  <span className="hidden text-xs leading-snug text-[var(--muted-foreground)] lg:block">{s.tip}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div aria-live="polite" className="mt-3 rounded-2xl bg-[var(--layer-hover)] p-3">
        {current ? (
          <>
            <p className="text-xs text-[var(--foreground)]">
              <span className="font-semibold lg:hidden">{current.tip} </span>
              {current.todo}
            </p>
            <button
              type="button"
              onClick={() => (lastStep ? onNextSentence() : onStep(step! + 1))}
              className="mt-2 w-full rounded-full border border-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)]"
            >
              {lastStep ? "Sang câu tiếp theo →" : `Xong, sang bước ${step! + 2}: ${PRACTICE_STEPS[step! + 1].label} →`}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onStep(0)}
            className="w-full rounded-full bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--primary-foreground)] hover:opacity-90"
          >
            <ShadowIcon name="play" className="mr-1.5 inline size-3.5 align-[-2px]" />
            Bắt đầu từ bước 1
          </button>
        )}
      </div>
    </section>
  );
}

/** How many sentence numbers the navigator shows at once. */
const AROUND = 7;

/**
 * Where you are in a lesson of any length: progress, a few sentence numbers
 * around the current turn, and a box to jump to any sentence.
 */
export function SentenceNavigator({
  total,
  from,
  to,
  practiced,
  onGo,
}: {
  total: number;
  /** First and last sentence of the current turn (0-based). */
  from: number;
  to: number;
  practiced: ReadonlySet<number>;
  onGo: (idx: number) => void;
}) {
  const [jump, setJump] = useState("");
  const size = Math.min(total, Math.max(AROUND, to - from + 3));
  const first = Math.max(0, Math.min(total - size, from - Math.floor((size - (to - from + 1)) / 2)));
  const arrow =
    "flex size-8 shrink-0 items-center justify-center rounded-full text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-30";
  return (
    <nav aria-label="Chọn câu" className="rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-3">
      <div className="flex items-center gap-3 text-xs tabular-nums text-[var(--muted-foreground)]">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--border)]">
          <span className="block h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(practiced.size / Math.max(1, total)) * 100}%` }} />
        </span>
        <span>
          Đã luyện <strong className="text-[var(--foreground)]">{practiced.size}/{total}</strong> câu
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" className={arrow} disabled={from === 0} aria-label="Lùi một câu" onClick={() => onGo(from - 1)}>‹</button>
          <ol className="flex gap-1">
            {Array.from({ length: size }, (_, k) => first + k).map((i) => {
              const inTurn = i >= from && i <= to;
              const done = practiced.has(i);
              return (
                // Only the turn and its neighbours fit on a phone.
                <li key={i} className={i < from - 2 || i > to + 2 ? "hidden sm:block" : undefined}>
                  <button
                    type="button"
                    onClick={() => onGo(i)}
                    aria-current={inTurn ? "true" : undefined}
                    aria-label={`Câu ${i + 1}${done ? " — đã luyện" : ""}`}
                    className={`h-8 min-w-8 rounded-full px-1.5 text-xs font-semibold tabular-nums transition ${
                      inTurn
                        ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm"
                        : done
                          ? "bg-emerald-500/15 text-emerald-500"
                          : "text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
                    }`}
                  >
                    {i + 1}
                  </button>
                </li>
              );
            })}
          </ol>
          <button type="button" className={arrow} disabled={to >= total - 1} aria-label="Tới một câu" onClick={() => onGo(from + 1)}>›</button>
        </div>
        <form
          className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]"
          onSubmit={(ev) => {
            ev.preventDefault();
            const n = Number(jump);
            if (Number.isInteger(n) && n >= 1 && n <= total) onGo(n - 1);
            setJump("");
          }}
        >
          <label className="flex items-center gap-1.5">
            Đến câu
            <input
              inputMode="numeric"
              value={jump}
              onChange={(ev) => setJump(ev.target.value.replace(/\D/g, ""))}
              placeholder={String(from + 1)}
              className="h-8 w-16 rounded-full border border-[var(--border)] bg-transparent px-3 text-center text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
            />
          </label>
        </form>
      </div>
    </nav>
  );
}
