"use client";

import { useState, type RefObject } from "react";
import type { PitchPoint } from "@/components/learn/shadowing-types";

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)}, ${cx} ${((prev.y + curr.y) / 2).toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function ShadowingPitchChart({
  takeUrl,
  durationMs,
  takeRef,
  pitchCurve,
  onCompare,
  onEvaluate,
  evaluating,
  canEvaluate,
}: {
  takeUrl: string;
  durationMs: number;
  takeRef: RefObject<HTMLAudioElement | null>;
  pitchCurve?: PitchPoint[];
  onCompare: () => void;
  onEvaluate?: () => void;
  evaluating?: boolean;
  canEvaluate?: boolean;
}) {
  const [playingUser, setPlayingUser] = useState(false);

  const toggleUserAudio = () => {
    const el = takeRef.current;
    if (!el) return;
    if (el.paused) {
      el.currentTime = 0;
      void el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  };

  const w = 600;
  const h = 92;
  const padX = 28;
  const pts = pitchCurve && pitchCurve.length >= 2 ? pitchCurve : [];
  const stepX = pts.length > 1 ? (w - padX * 2) / (pts.length - 1) : 0;
  const toY = (val: number) => Math.max(10, Math.min(h - 14, h - 14 - (val / 100) * (h - 26)));

  const nativePts = pts.map((p, i) => ({ x: padX + i * stepX, y: toY(p.native) }));
  const userPts = pts.map((p, i) => ({ x: padX + i * stepX, y: toY(p.user) }));

  return (
    <div className="mx-3 mb-2.5 space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-2.5 text-left">
      <audio
        ref={takeRef}
        src={takeUrl}
        className="hidden"
        onPlay={() => setPlayingUser(true)}
        onPause={() => setPlayingUser(false)}
        onEnded={() => setPlayingUser(false)}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleUserAudio}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--background-1)] px-3 py-1.5 font-semibold text-[var(--foreground)] transition hover:border-[var(--primary)]"
          >
            <span>{playingUser ? "⏸" : "▶"}</span>
            <span>Bản ghi của bạn · {(durationMs / 1000).toFixed(1)}s</span>
          </button>
          <button
            type="button"
            onClick={onCompare}
            className="rounded-full border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-3 py-1.5 font-semibold text-[var(--primary)] transition hover:bg-[var(--primary)]/20"
          >
            Nghe mẫu → Nghe bạn
          </button>
        </div>

        {canEvaluate && onEvaluate && (
          <button
            type="button"
            disabled={evaluating}
            onClick={onEvaluate}
            className="rounded-full bg-[var(--primary)] px-3.5 py-1.5 font-semibold text-[var(--primary-foreground)] shadow-sm transition hover:opacity-90 disabled:opacity-50"
          >
            {evaluating ? "Đang chấm điểm…" : "Chấm điểm & nhấn nhá AI"}
          </button>
        )}
      </div>

      {pts.length >= 2 && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--background-1)] p-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
            <span className="font-semibold text-[var(--foreground)]">Đường nhấn nhá (Pitch Accent)</span>
            <span>Liền: Giọng mẫu · Nét đứt: Giọng bạn</span>
          </div>
          <svg viewBox={`0 0 ${w} ${h + 20}`} className="h-16 w-full overflow-visible">
            <line x1="0" y1="20" x2={w} y2="20" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
            <line x1="0" y1="50" x2={w} y2="50" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
            <line x1="0" y1="78" x2={w} y2="78" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
            <path d={buildSmoothPath(nativePts)} fill="none" stroke="var(--primary)" strokeWidth="2.75" strokeLinecap="round" />
            <path d={buildSmoothPath(userPts)} fill="none" stroke="#f59e0b" strokeWidth="2.25" strokeDasharray="6 4" strokeLinecap="round" />
            {pts.map((p, i) => (
              <text
                key={`${p.label}-${i}`}
                x={padX + i * stepX}
                y={h + 12}
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
                opacity="0.7"
              >
                {p.label}
              </text>
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
