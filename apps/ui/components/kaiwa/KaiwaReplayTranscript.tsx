"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@/lib/kaiwa/client";
import type { KaiwaTurn } from "@/lib/kaiwa/types";

interface KaiwaReplayTranscriptProps {
  durationSec: number;
  turns: KaiwaTurn[];
}

const WAVE_HEIGHTS = [10, 18, 14, 22, 12, 19, 24, 15, 9, 17, 21, 13, 18, 10, 22, 16, 11, 19, 14, 8, 17, 21, 12, 15, 9, 16];

export function KaiwaReplayTranscript({
  durationSec,
  turns,
}: KaiwaReplayTranscriptProps) {
  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [speed, setSpeed] = useState<0.8 | 1 | 1.25>(1);
  const [showFurigana, setShowFurigana] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setCurrentSec((prev) => {
        if (prev + speed >= durationSec) {
          setPlaying(false);
          return durationSec;
        }
        return prev + speed;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [playing, speed, durationSec]);

  const cycleSpeed = () => {
    setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 0.8 : 1));
  };

  const jumpToTurn = (sec: number) => {
    setCurrentSec(sec);
    setPlaying(true);
  };

  const pct = durationSec > 0 ? Math.min(100, (currentSec / durationSec) * 100) : 0;

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Audio Player */}
      <section className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white hover:bg-indigo-700"
            aria-label={playing ? "Tạm dừng" : "Phát ghi âm"}
          >
            {playing ? "❚❚" : "▶"}
          </button>

          <div className="flex-1 space-y-1.5">
            <div className="flex h-6 items-center gap-1">
              {WAVE_HEIGHTS.map((h, idx) => {
                const barPct = ((idx + 1) / WAVE_HEIGHTS.length) * 100;
                const active = barPct <= pct;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Tua tới ${Math.round(barPct)}%`}
                    onClick={() => setCurrentSec(Math.round((barPct / 100) * durationSec))}
                    style={{ height: `${h}px` }}
                    className={`w-1.5 flex-1 rounded-full transition ${
                      active ? "bg-indigo-600" : "bg-gray-200 hover:bg-indigo-300"
                    }`}
                  />
                );
              })}
            </div>
            <div className="flex justify-between text-[11px] tabular-nums text-gray-500">
              <span>{formatDuration(currentSec)}</span>
              <span>Bản ghi âm cuộc gọi · {formatDuration(durationSec)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100"
          >
            {speed}x
          </button>
        </div>
      </section>

      {/* Chat-Bubble Transcript */}
      <section className="flex flex-1 flex-col rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h2 className="text-sm font-bold text-gray-900">
            Transcript cuộc hội thoại (dạng tin nhắn)
          </h2>
          <button
            type="button"
            onClick={() => setShowFurigana((v) => !v)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              showFurigana
                ? "bg-indigo-50 text-indigo-700"
                : "bg-gray-100 text-gray-600"
            }`}
          >
            Furigana: {showFurigana ? "Bật" : "Tắt"}
          </button>
        </div>

        <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1">
          {turns.map((t) => {
            const isAi = t.role === "ai";
            const hasMistake = !isAi && t.feedback && t.feedback.original !== t.feedback.natural;
            const isActive =
              currentSec >= t.timestampSec && currentSec < t.timestampSec + t.durationSec;

            return (
              <div
                key={t.id}
                className={`flex items-end gap-2 ${isAi ? "flex-row" : "flex-row-reverse"}`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                    isAi
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                      : "border-gray-900 bg-gray-900 text-white"
                  }`}
                >
                  {isAi ? "先" : "Bạn"}
                </div>
                <div className={`flex max-w-[82%] flex-col ${isAi ? "items-start" : "items-end"}`}>
                  <button
                    type="button"
                    onClick={() => jumpToTurn(t.timestampSec)}
                    className={`w-full rounded-2xl border px-4 py-2.5 text-left text-sm leading-relaxed transition ${
                      isAi
                        ? "border-gray-200 bg-gray-50 text-gray-900 hover:border-indigo-300"
                        : hasMistake
                          ? "border-amber-300 bg-amber-50 text-gray-900 hover:border-amber-400"
                          : "border-indigo-200 bg-indigo-50 text-indigo-950 hover:border-indigo-300"
                    } ${isActive ? "ring-2 ring-indigo-500/40" : ""}`}
                  >
                    <p>{showFurigana && t.furigana ? t.furigana : t.ja}</p>
                    <p className="mt-1 text-xs text-gray-500">{t.vi}</p>
                  </button>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-gray-500">
                    <span className="font-semibold text-indigo-600">
                      ▶ {formatDuration(t.timestampSec)}
                    </span>
                    <span>{isAi ? "AI Sensei" : "Bạn"}</span>
                    {hasMistake && (
                      <span className="font-semibold text-amber-700">● Có góp ý</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
