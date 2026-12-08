"use client";

import { useState } from "react";
import Link from "next/link";
import type { KaiwaScoreBreakdown, KaiwaTurn, SrsSuggestion } from "@/lib/kaiwa/types";

interface KaiwaSummaryReportProps {
  scores: KaiwaScoreBreakdown;
  turns: KaiwaTurn[];
}

export function KaiwaSummaryReport({ scores, turns }: KaiwaSummaryReportProps) {
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const mistakeTurns = turns.filter((t) => t.role === "user" && t.feedback);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      {/* IELTS-style Score Card */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">
            Đánh giá năng lực nói (Chuẩn IELTS × JLPT {scores.jlptTarget})
          </h2>
          <span className="text-xs text-gray-500">4 tiêu chí</span>
        </div>

        <div className="mt-4 grid gap-5 sm:grid-cols-[160px_1fr] sm:items-center">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
              Điểm tổng
            </p>
            <p className="mt-1 text-3xl font-extrabold text-indigo-950">
              {scores.overall.toFixed(1)}
              <span className="text-sm font-semibold text-indigo-600">/{scores.maxScore}.0</span>
            </p>
            <span className="mt-2 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
              {scores.verdict}
            </span>
          </div>

          <div className="space-y-2.5">
            {scores.criteria.map((c) => {
              const pct = Math.round((c.score / scores.maxScore) * 100);
              return (
                <div key={c.key} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-gray-700">
                    <span>
                      {c.labelVi} <span className="text-gray-400">({c.labelEn})</span>
                    </span>
                    <span className="font-bold text-gray-900">{c.score.toFixed(1)}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${
                        c.score >= 8 ? "bg-emerald-600" : "bg-indigo-600"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mistake Analysis */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">
            Phân tích lỗi sai &amp; Gợi ý tự nhiên hơn
          </h2>
          <span className="text-xs text-gray-500">{mistakeTurns.length} điểm lưu ý</span>
        </div>

        <div className="mt-3 space-y-3">
          {mistakeTurns.length === 0 ? (
            <p className="py-4 text-center text-xs text-gray-500">
              Không có lỗi đáng chú ý trong phiên này.
            </p>
          ) : (
            mistakeTurns.map((t) => {
              const fb = t.feedback!;
              return (
                <div
                  key={t.id}
                  className="rounded-xl border border-gray-200 bg-gray-50 p-3.5"
                >
                  <span
                    className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                      fb.errorType === "Ngữ pháp"
                        ? "bg-red-50 text-red-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {fb.errorType}
                  </span>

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
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                                isSaved
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                              }`}
                            >
                              {isSaved ? "✓ Đã lưu từ vào SRS" : `+ Lưu từ: ${s.label}`}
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
      </section>
    </div>
  );
}
