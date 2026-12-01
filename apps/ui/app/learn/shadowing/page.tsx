import type { Metadata } from "next";
import { Suspense } from "react";
import { ShadowingGate } from "./gate";

export const metadata: Metadata = {
  title: "Shadowing",
  description: "Nghe, lặp từng câu và nói theo bài tiếng Nhật.",
  robots: { index: false, follow: true },
};

/** My shadowing: continue where I stopped, recent videos and practice totals. */
export default function ShadowingPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <ShadowingGate />
    </Suspense>
  );
}
