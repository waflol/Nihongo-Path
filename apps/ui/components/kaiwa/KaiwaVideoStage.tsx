"use client";

import { useState } from "react";
import type { KaiwaScenario, KaiwaTurn } from "@/lib/kaiwa/types";

interface KaiwaVideoStageProps {
  scenario: KaiwaScenario;
  lastAiTurn?: KaiwaTurn;
  isThinking: boolean;
  isSpeaking: boolean;
  autoSpeak: boolean;
  hideScript: boolean;
  showFurigana: boolean;
  cameraOn: boolean;
  onToggleAutoSpeak: () => void;
  onReplayVoice: () => void;
}

export function KaiwaVideoStage({
  scenario,
  lastAiTurn,
  isThinking,
  isSpeaking,
  autoSpeak,
  hideScript,
  showFurigana,
  cameraOn,
  onToggleAutoSpeak,
  onReplayVoice,
}: KaiwaVideoStageProps) {
  const [showVi, setShowVi] = useState(false);
  const [peekLast, setPeekLast] = useState(false);

  return (
    <div className="relative flex h-full min-h-[440px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950/90 to-slate-900 p-5 text-white shadow-xl">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(99,102,241,0.24),transparent_60%)]"
      />

      {/* Top status inside video */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/45 px-3.5 py-1.5 text-xs font-medium backdrop-blur-md">
          <span className="flex h-3 items-end gap-0.5">
            <span
              className={`w-0.5 rounded-full bg-indigo-400 transition-all ${
                isSpeaking ? "h-3 animate-bounce" : "h-1.5"
              }`}
            />
            <span
              className={`w-0.5 rounded-full bg-indigo-300 transition-all ${
                isSpeaking ? "h-2 animate-pulse" : "h-2.5"
              }`}
            />
            <span
              className={`w-0.5 rounded-full bg-indigo-400 transition-all ${
                isSpeaking ? "h-3 animate-bounce" : "h-1.5"
              }`}
            />
          </span>
          <span>
            {isThinking
              ? `${scenario.senseiName} đang suy nghĩ...`
              : isSpeaking
                ? `${scenario.senseiName} đang nói...`
                : `${scenario.senseiName} đang lắng nghe`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {hideScript && (
            <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white shadow-xs">
              Đang ẩn script
            </span>
          )}
          <button
            type="button"
            onClick={onToggleAutoSpeak}
            className={`rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md transition ${
              autoSpeak
                ? "border-indigo-400/50 bg-indigo-600/80 text-white"
                : "border-white/15 bg-black/45 text-gray-300"
            }`}
          >
            {autoSpeak ? "Giọng nói: Bật" : "Giọng nói: Tắt"}
          </button>
          {lastAiTurn && (
            <button
              type="button"
              onClick={onReplayVoice}
              className="rounded-full border border-white/15 bg-black/45 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/15"
            >
              ↻ Nghe lại
            </button>
          )}
          <span className="rounded-full border border-white/10 bg-black/45 px-3 py-1 text-xs text-gray-200 backdrop-blur-md">
            {scenario.settingLabel}
          </span>
        </div>
      </div>

      {/* Center Expressive AI Sensei Avatar */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center py-4 text-center">
        <div
          className={`relative flex h-36 w-36 items-center justify-center rounded-full border-4 bg-gradient-to-b from-indigo-400/25 to-slate-800/90 shadow-2xl transition-all duration-300 ${
            isSpeaking
              ? "scale-105 border-indigo-400 ring-8 ring-indigo-500/30"
              : isThinking
                ? "border-amber-300/70 ring-4 ring-amber-400/20"
                : "border-white/25 ring-4 ring-indigo-500/10"
          }`}
        >
          {/* Expressive Portrait SVG */}
          <svg
            viewBox="0 0 120 120"
            className="h-32 w-32 drop-shadow-md"
            aria-label={scenario.senseiName}
          >
            {/* Hair back */}
            <ellipse cx="60" cy="58" rx="38" ry="42" fill="#1e1b4b" />
            {/* Neck & Shoulders */}
            <path d="M32 114 C32 92, 88 92, 88 114 Z" fill="#4f46e5" />
            <rect x="52" y="80" width="16" height="18" rx="6" fill="#fde2c8" />
            {/* Face */}
            <ellipse cx="60" cy="58" rx="26" ry="30" fill="#fde2c8" />
            {/* Hair bangs */}
            <path
              d="M33 52 C34 26, 86 26, 87 52 C78 38, 66 36, 60 44 C54 36, 42 38, 33 52 Z"
              fill="#1e1b4b"
            />
            {/* Eyes */}
            <ellipse cx="49" cy="58" rx="3.2" ry={isThinking ? 1.5 : 3.6} fill="#1f2937" />
            <ellipse cx="71" cy="58" rx="3.2" ry={isThinking ? 1.5 : 3.6} fill="#1f2937" />
            <circle cx="50" cy="56.8" r="1.1" fill="#ffffff" />
            <circle cx="72" cy="56.8" r="1.1" fill="#ffffff" />
            {/* Rosy cheeks */}
            <ellipse cx="43" cy="66" rx="4" ry="2.2" fill="#fda4af" opacity="0.55" />
            <ellipse cx="77" cy="66" rx="4" ry="2.2" fill="#fda4af" opacity="0.55" />
            {/* Expressive Mouth: open/animated when speaking, warm smile otherwise */}
            {isSpeaking ? (
              <ellipse
                cx="60"
                cy="74"
                rx="6"
                ry="4.5"
                fill="#be123c"
                className="animate-pulse"
              />
            ) : (
              <path
                d="M52 72 Q60 79 68 72"
                fill="none"
                stroke="#9f1239"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
          </svg>
        </div>

        <h3 className="mt-3 text-base font-semibold text-white">{scenario.senseiName}</h3>
        <p className="text-xs text-gray-300">{scenario.senseiRole}</p>
      </div>

      {/* Bottom Subtitle OR Hide-Script Listening Pill */}
      <div className="relative z-10 flex flex-col items-center gap-2">
        {hideScript ? (
          <div className="flex flex-col items-center gap-2">
            {peekLast && lastAiTurn && (
              <div className="max-w-xl rounded-xl border border-white/15 bg-black/75 px-4 py-2.5 text-center backdrop-blur-md">
                <p className="text-sm font-medium text-white">
                  {showFurigana && lastAiTurn.furigana ? lastAiTurn.furigana : lastAiTurn.ja}
                </p>
                <p className="mt-1 text-xs text-gray-300">{lastAiTurn.vi}</p>
              </div>
            )}
            <div className="inline-flex items-center gap-3 rounded-full border border-white/15 bg-black/55 px-4 py-2 text-xs backdrop-blur-md">
              <span className="flex items-center gap-1.5 text-indigo-300">
                <span className="h-2 w-2 animate-ping rounded-full bg-indigo-400" />
                Đang ẩn script — Luyện nghe trực tiếp
              </span>
              {lastAiTurn && (
                <button
                  type="button"
                  onClick={() => setPeekLast((v) => !v)}
                  className="rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-white hover:bg-white/25"
                >
                  {peekLast ? "Ẩn lại" : "Xem tạm câu vừa rồi"}
                </button>
              )}
            </div>
          </div>
        ) : (
          lastAiTurn && (
            <div className="w-full max-w-2xl rounded-xl border border-white/15 bg-black/65 px-5 py-3 text-center backdrop-blur-md">
              <p className="text-base font-medium leading-relaxed text-white">
                {showFurigana && lastAiTurn.furigana ? lastAiTurn.furigana : lastAiTurn.ja}
              </p>
              {showVi && <p className="mt-1 text-xs text-gray-300">{lastAiTurn.vi}</p>}
              <button
                type="button"
                onClick={() => setShowVi((v) => !v)}
                className="mt-1.5 text-[11px] font-semibold text-indigo-300 hover:text-indigo-200"
              >
                {showVi ? "Ẩn dịch tiếng Việt" : "Hiện dịch tiếng Việt"}
              </button>
            </div>
          )
        )}
      </div>

      {/* Learner PiP */}
      <div className="absolute right-4 bottom-4 z-20 flex h-24 w-32 flex-col items-center justify-center rounded-xl border border-white/20 bg-gray-800/90 text-xs text-gray-300 shadow-md backdrop-blur-xs">
        {cameraOn ? (
          <>
            <div className="h-8 w-8 rounded-full bg-gray-600" />
            <span className="mt-1 text-[11px] font-medium text-white">Bạn</span>
          </>
        ) : (
          <span className="text-[11px] text-gray-400">Camera tắt</span>
        )}
      </div>
    </div>
  );
}
