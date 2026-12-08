"use client";

import { useState } from "react";
import type { KaiwaTurn } from "@/lib/kaiwa/types";

interface KaiwaChatPanelProps {
  turns: KaiwaTurn[];
  hideScript: boolean;
  showFurigana: boolean;
  isThinking: boolean;
  onSendMessage: (textJa: string) => void;
}

export function KaiwaChatPanel({
  turns,
  hideScript,
  showFurigana,
  isThinking,
  onSendMessage,
}: KaiwaChatPanelProps) {
  const [draft, setDraft] = useState("");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isThinking) return;
    onSendMessage(draft.trim());
    setDraft("");
  };

  return (
    <div className="flex h-full min-h-[460px] flex-col rounded-xl border border-gray-200 bg-white">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {turns.map((t) => {
          const isAi = t.role === "ai";
          const isBlurred = isAi && hideScript && !revealedIds[t.id];
          return (
            <div
              key={t.id}
              className={`flex flex-col ${isAi ? "items-start" : "items-end"}`}
            >
              <div
                onClick={() => {
                  if (isAi && hideScript) {
                    setRevealedIds((prev) => ({ ...prev, [t.id]: !prev[t.id] }));
                  }
                }}
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  isAi
                    ? "border border-gray-200 bg-gray-50 text-gray-900"
                    : "bg-indigo-600 text-white"
                } ${isAi && hideScript ? "cursor-pointer" : ""}`}
              >
                <p className={isBlurred ? "select-none blur-xs" : ""}>
                  {showFurigana && t.furigana ? t.furigana : t.ja}
                </p>
                {isBlurred && (
                  <span className="mt-1 block text-[11px] font-medium text-indigo-600">
                    Bấm để hiện chữ
                  </span>
                )}
              </div>
              <span className="mt-1 text-[11px] text-gray-400">
                {isAi ? "AI Sensei" : "Bạn"}
              </span>
            </div>
          );
        })}
        {isThinking && (
          <div className="text-xs italic text-gray-400">Sensei đang trả lời...</div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-gray-100 p-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Nhập câu tiếng Nhật..."
          className="flex-1 rounded-xl border border-gray-200 px-3.5 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || isThinking}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          Gửi
        </button>
      </form>
    </div>
  );
}
