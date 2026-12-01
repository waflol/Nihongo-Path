import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShadowingCardsLesson } from "@/components/learn/shadowing-cards";
import { shadowingMode } from "@/components/learn/shadowing-mode-tabs";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Shadowing — Câu ví dụ từ thẻ của tôi",
  robots: { index: false, follow: false },
};

type Search = { searchParams: Promise<{ mode?: string | string[] }> };

export default function ShadowingCardsPage({ searchParams }: Search) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}

async function Gate({ searchParams }: Search) {
  const { mode } = await searchParams;
  const session = await getSession();
  if (!session.authenticated) redirect("/login?from=/learn/shadowing/cards");
  return <ShadowingCardsLesson key={String(mode)} mode={shadowingMode(mode)} />;
}
