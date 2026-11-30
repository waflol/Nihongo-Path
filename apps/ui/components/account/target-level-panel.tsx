"use client";

import { useState } from "react";
import { LevelSelect } from "@/components/learn/level-select";
import { saveTargetLevel, useExamLevel } from "@/components/learn/use-exam-level";

/** `/account`: the JLPT level the learner is preparing for (NP-411). */
export function TargetLevelPanel({ accountLevel }: { accountLevel: string | null }) {
  const [level] = useExamLevel(accountLevel);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function pick(next: string) {
    setState("saving");
    setState((await saveTargetLevel(next)) ? "saved" : "error");
  }

  return (
    <section className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6">
      <h2 className="text-sm font-semibold text-[var(--foreground)]">Mức độ muốn thi</h2>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
        Khu Luyện thi JLPT hiện đề và dạng bài của cấp này.
      </p>
      <div className="mt-2">
        <LevelSelect value={level} onChange={(v) => void pick(v)} />
      </div>
      <p role="status" className="mt-2 min-h-4 text-xs text-[var(--muted-foreground)]">
        {state === "saving" ? "Đang lưu…" : state === "saved" ? "Đã lưu." : state === "error" ? "Chưa lưu được vào tài khoản — thử lại." : ""}
      </p>
    </section>
  );
}
