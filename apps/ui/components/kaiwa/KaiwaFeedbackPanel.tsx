"use client";

import { useState } from "react";
import Link from "next/link";
import type { KaiwaTurn, SrsSuggestion } from "@/lib/kaiwa/types";

interface KaiwaFeedbackPanelProps {
  turns: KaiwaTurn[];
}

export function KaiwaFeedbackPanel({ turns }: KaiwaFeedbackPanelProps) {
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const feedbackTurns = turns.filter((t) => t.role === "user" && t.feedback);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between border-b border-gray-100 pb-3">
        <div>
          <h3 className="text-sm font-bold text-gray-900">Phản hồi sau lượt nói</h3>
          <p className="text-xs text-gray-500">Góp ý nhẹ nhàng &amp; lưu SRS</p>
        </div>
        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
          {feedbackTurns.length} lượt
        </span>
      </div>

      <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1">
        {feedbackTurns.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 p-6 text-center text-xs text-gray-500">
            Hãy nói hoặc nhắn một câu tiếng Nhật, Sensei sẽ gợi ý cách diễn đạt tự nhiên hơn tại đây.
          </div>
        ) : (
          feedbackTurns.map((turn) => {
            const fb = turn.feedback!;
            return (
              <div
                key={turn.id}
                className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      fb.errorType === "Ngữ pháp"
                        ? "bg-red-50 text-red-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {fb.errorType}
                  </span>
                </div>

                <div className="mt-2 space-y-1 text-xs">
                  {fb.original !== fb.natural && (
                    <p className="text-red-700 line-through">{fb.original}</p>
                  )}
                  <p className="font-semibold text-emerald-800">{fb.natural}</p>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-gray-600">
                  {fb.explanation}
                </p>

                {fb.suggestions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {fb.suggestions.map((s: SrsSuggestion) => {
                      const isSaved = !!savedIds[s.id];
                      if (s.kind === "vocab") {
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => toggleSave(s.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                              isSaved
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                            }`}
                          >
                            <span>{isSaved ? "✓ Đã lưu từ" : `+ Lưu từ: ${s.label}`}</span>
                          </button>
                        );
                      }
                      return (
                        <div
                          key={s.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px]"
                        >
                          <Link
                            href={s.grammarId ? `/learn/grammar/${s.grammarId}` : "/learn/grammar"}
                            className="font-semibold text-indigo-700 hover:underline"
                          >
                            Ngữ pháp: {s.label}
                          </Link>
                          <button
                            type="button"
                            onClick={() => toggleSave(s.id)}
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              isSaved
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-gray-100 text-gray-700 hover:bg-indigo-50 hover:text-indigo-700"
                            }`}
                          >
                            {isSaved ? "✓ SRS" : "+ Ôn SRS"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
