import type { Metadata } from "next";
import { Suspense } from "react";
import { LearnExamsGate } from "./gate";

export const metadata: Metadata = {
  title: "Luyện thi JLPT",
  description: "Thi thử có tính giờ và luyện tập theo từng phần, từng dạng 問題.",
  // Private learning area — never indexed (spec §17.3).
  robots: { index: false, follow: true },
};

/**
 * The JLPT area (NP-414): timed mock exams and practice by part, for the
 * learner's target level.
 */
export default function LearnExamsPage({ searchParams }: { searchParams: Promise<{ mode?: string; level?: string }> }) {
  return (
    <Suspense
      fallback={
        <p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">
          Đang tải…
        </p>
      }
    >
      <LearnExamsGate searchParams={searchParams} />
    </Suspense>
  );
}
