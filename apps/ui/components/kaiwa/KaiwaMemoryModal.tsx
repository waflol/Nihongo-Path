"use client";

import { useState } from "react";
import type { UserKaiwaMemory } from "@/lib/kaiwa/types";

interface KaiwaMemoryModalProps {
  open: boolean;
  memories: UserKaiwaMemory[];
  onClose: () => void;
  onAdd: (fact: string, category: UserKaiwaMemory["category"]) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

const CATEGORY_LABELS: Record<UserKaiwaMemory["category"], string> = {
  habit: "Thói quen",
  goal: "Mục tiêu",
  interest: "Sở thích",
};

export function KaiwaMemoryModal({
  open,
  memories,
  onClose,
  onAdd,
  onRemove,
}: KaiwaMemoryModalProps) {
  const [fact, setFact] = useState("");
  const [category, setCategory] = useState<UserKaiwaMemory["category"]>("habit");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fact.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onAdd(fact.trim(), category);
      setFact("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Ký ức của Sensei</h2>
            <p className="mt-1 text-xs text-gray-500">
              Sensei ghi nhớ thói quen và mục tiêu của bạn để mở lời tự nhiên như người thân.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as UserKaiwaMemory["category"])}
            className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-700"
          >
            <option value="habit">Thói quen</option>
            <option value="goal">Mục tiêu</option>
            <option value="interest">Sở thích</option>
          </select>
          <input
            type="text"
            value={fact}
            onChange={(e) => setFact(e.target.value)}
            placeholder="VD: Thường đi làm lúc 8h sáng, thích uống matcha..."
            className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!fact.trim() || submitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Thêm
          </button>
        </form>

        <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1">
          {memories.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-400">
              Chưa có ký ức nào. Hãy thêm thói quen để Sensei hiểu bạn hơn.
            </p>
          ) : (
            memories.map((m) => (
              <div
                key={m.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5"
              >
                <div>
                  <span className="inline-block rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                    {CATEGORY_LABELS[m.category]}
                  </span>
                  <p className="mt-1 text-sm text-gray-800">{m.fact}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(m.id)}
                  className="shrink-0 text-xs font-medium text-gray-400 hover:text-red-600"
                >
                  Xóa
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
