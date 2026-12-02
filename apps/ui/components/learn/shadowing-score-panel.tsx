"use client";

import type { ShadowingEvaluation, WordEvalStatus } from "@/components/learn/shadowing-types";

const STATUS_LABEL: Record<WordEvalStatus, { label: string; badge: string; dot: string }> = {
  ok: { label: "Chuẩn", badge: "bg-emerald-500/15 text-emerald-500", dot: "bg-emerald-500" },
  pitch: { label: "Lệch nhấn nhá", badge: "bg-amber-500/15 text-amber-500", dot: "bg-amber-500" },
  error: { label: "Sai / thiếu âm", badge: "bg-red-500/15 text-red-500", dot: "bg-red-500" },
};

function MetricBar({ label, value }: { label: string; value: number }) {
  const color = value >= 85 ? "bg-emerald-500" : value >= 70 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="space-y-1.5 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--muted-foreground)]">{label}</span>
        <strong className="tabular-nums text-[var(--foreground)]">{value}%</strong>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--background-1)]">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function ShadowingScorePanel({
  evaluation,
  evaluating,
  error,
  selectedIdx,
  onSelectWord,
}: {
  evaluation: ShadowingEvaluation | null;
  evaluating: boolean;
  error: string | null;
  selectedIdx: number | null;
  onSelectWord: (idx: number) => void;
}) {
  if (evaluating) {
    return (
      <div className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-4">
        <div className="flex items-center gap-3">
          <div className="size-14 animate-pulse rounded-full bg-[var(--layer-hover)]" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-28 animate-pulse rounded bg-[var(--layer-hover)]" />
            <div className="h-3 w-full animate-pulse rounded bg-[var(--layer-hover)]" />
          </div>
        </div>
        <p className="text-xs text-[var(--muted-foreground)]">AI đang nghe và phân tích phát âm &amp; nhấn nhá…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-3xl border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-500">
        {error}
      </div>
    );
  }

  if (!evaluation) {
    return (
      <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--background-1)] p-5 text-center text-xs text-[var(--muted-foreground)]">
        <p className="font-semibold text-[var(--foreground)]">Chấm điểm &amp; Phân tích nhấn nhá</p>
        <p className="mt-1.5 leading-relaxed">
          Bấm <strong>Ghi âm</strong> đọc theo video, sau đó bấm <strong>Chấm điểm &amp; nhấn nhá AI</strong> để xem điểm số, lỗi phát âm và đường cao độ từng từ.
        </p>
      </div>
    );
  }

  const activeIdx = selectedIdx !== null && evaluation.words[selectedIdx] ? selectedIdx : 0;
  const activeWord = evaluation.words[activeIdx];
  const scoreTone =
    evaluation.overallScore >= 85
      ? "border-emerald-500 text-emerald-500"
      : evaluation.overallScore >= 70
        ? "border-amber-500 text-amber-500"
        : "border-red-500 text-red-500";

  return (
    <div className="space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-4">
      <div className="flex items-center gap-3.5 border-b border-[var(--border)] pb-3.5">
        <div className={`flex size-16 shrink-0 flex-col items-center justify-center rounded-full border-4 ${scoreTone}`}>
          <span className="text-xl font-extrabold tabular-nums leading-none text-[var(--foreground)]">{evaluation.overallScore}</span>
          <span className="text-[10px] text-[var(--muted-foreground)]">/ 100</span>
        </div>
        <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">{evaluation.summary}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <MetricBar label="Phát âm" value={evaluation.metrics.pronunciation} />
        <MetricBar label="Nhấn nhá (Pitch)" value={evaluation.metrics.pitch} />
        <MetricBar label="Nhịp độ" value={evaluation.metrics.fluency} />
        <MetricBar label="Độ đầy đủ" value={evaluation.metrics.completeness} />
      </div>

      {activeWord && (
        <div className="space-y-1.5 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span lang="ja" className="text-sm font-bold text-[var(--foreground)]">
              {activeWord.text}{" "}
              {activeWord.reading && <span className="font-normal text-[var(--muted-foreground)]">({activeWord.reading})</span>}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_LABEL[activeWord.status].badge}`}>
              {STATUS_LABEL[activeWord.status].label}
            </span>
          </div>
          {activeWord.pitchPattern && (
            <p className="text-[var(--muted-foreground)]">
              Trọng âm: <strong className="text-[var(--foreground)]">{activeWord.pitchPattern}</strong>
            </p>
          )}
          {activeWord.feedback && <p className="leading-relaxed text-[var(--foreground)]">{activeWord.feedback}</p>}
        </div>
      )}

      {evaluation.words.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-foreground)]">Chi tiết từng từ</p>
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
            {evaluation.words.map((w, i) => {
              const st = STATUS_LABEL[w.status];
              const isSelected = i === activeIdx;
              return (
                <button
                  key={`${w.text}-${i}`}
                  type="button"
                  onClick={() => onSelectWord(i)}
                  className={`flex w-full items-start gap-2.5 rounded-2xl border p-2.5 text-left text-xs transition ${
                    isSelected ? "border-[var(--primary)] bg-[var(--primary)]/5" : "border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)]/50"
                  }`}
                >
                  <span className={`mt-1 size-2 shrink-0 rounded-full ${st.dot}`} />
                  <span className="min-w-0 flex-1">
                    <span lang="ja" className="block font-semibold text-[var(--foreground)]">
                      {w.text} <span className="font-normal text-[var(--muted-foreground)]">· {st.label}</span>
                    </span>
                    {w.feedback && <span className="mt-0.5 block truncate text-[var(--muted-foreground)]">{w.feedback}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
