import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShadowingMine } from "@/components/learn/shadowing-mine";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Shadowing — Video của tôi",
  robots: { index: false, follow: false },
};

/** The learner's own videos: add a YouTube link, AI writes the transcript. */
export default function MyShadowingPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const session = await getSession();
  if (!session.authenticated) redirect("/login?from=/learn/shadowing/mine");
  return <ShadowingMine />;
}
