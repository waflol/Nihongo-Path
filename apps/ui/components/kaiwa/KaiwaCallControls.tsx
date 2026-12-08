"use client";

import { useRef, useState } from "react";
import { startJapaneseRecognition } from "@/lib/kaiwa/speech";

interface KaiwaCallControlsProps {
  hideScript: boolean;
  showFurigana: boolean;
  cameraOn: boolean;
  hintChips: string[];
  isThinking: boolean;
  onToggleHideScript: () => void;
  onToggleFurigana: () => void;
  onToggleCamera: () => void;
  onSendSpeech: (textJa: string) => void;
  onEndCall: () => void;
}

export function KaiwaCallControls({
  hideScript,
  showFurigana,
  cameraOn,
  hintChips,
  isThinking,
  onToggleHideScript,
  onToggleFurigana,
  onToggleCamera,
  onSendSpeech,
  onEndCall,
}: KaiwaCallControlsProps) {
  const [showHints, setShowHints] = useState(false);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const stopRecRef = useRef<(() => void) | null>(null);

  const toggleMic = () => {
    if (listening) {
      stopRecRef.current?.();
      stopRecRef.current = null;
      setListening(false);
      return;
    }
    setListening(true);
    stopRecRef.current = startJapaneseRecognition({
      onResult: (transcript) => {
        onSendSpeech(transcript);
      },
      onEnd: () => {
        setListening(false);
        stopRecRef.current = null;
      },
      onError: () => {
        setListening(false);
        stopRecRef.current = null;
      },
    });
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isThinking) return;
    onSendSpeech(draft.trim());
    setDraft("");
  };

  return (
    <div className="space-y-3">
      {showHints && hintChips.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {hintChips.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isThinking}
              onClick={() => {
                onSendSpeech(chip);
                setShowHints(false);
              }}
              className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Quick voice/text input */}
      <form onSubmit={handleSend} className="mx-auto flex max-w-2xl items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Nói hoặc nhập câu tiếng Nhật để trả lời Sensei..."
          className="flex-1 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || isThinking}
          className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          Gửi
        </button>
      </form>

      {/* Control Dock */}
      <div className="mx-auto flex w-fit flex-wrap items-center justify-center gap-2 rounded-full border border-gray-200 bg-white/95 px-4 py-2 shadow-sm backdrop-blur-md">
        <button
          type="button"
          onClick={toggleMic}
          disabled={isThinking}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
            listening
              ? "animate-pulse bg-indigo-600 text-white ring-4 ring-indigo-500/30"
              : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
          }`}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="23" />
          </svg>
          {listening ? "Đang nghe..." : "Nói (Mic)"}
        </button>

        <button
          type="button"
          onClick={onToggleCamera}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
            cameraOn
              ? "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              : "border-gray-800 bg-gray-900 text-white"
          }`}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M23 7l-7 5 7 5V7z" />
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
          </svg>
          {cameraOn ? "Camera" : "Cam tắt"}
        </button>

        <button
          type="button"
          onClick={onToggleHideScript}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
            hideScript
              ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
          {hideScript ? "Đang ẩn script" : "Ẩn script"}
        </button>

        <button
          type="button"
          onClick={onToggleFurigana}
          className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
            showFurigana
              ? "border-indigo-200 bg-indigo-50 text-indigo-700"
              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          Furigana: {showFurigana ? "Bật" : "Tắt"}
        </button>

        <button
          type="button"
          onClick={() => setShowHints((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
        >
          Gợi ý trả lời
        </button>

        <button
          type="button"
          onClick={onEndCall}
          className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
        >
          Kết thúc
        </button>
      </div>
    </div>
  );
}
