import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShadowingLibrary } from "@/components/learn/shadowing-library";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Cộng đồng",
  description: "Video và playlist shadowing dành cho người học.",
  robots: { index: false, follow: true },
};

/** Everything shared with learners: playlists and published shadowing videos. */
export default function CommunityPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const session = await getSession();
  if (!session.authenticated) redirect("/login?from=/community");
  return <ShadowingLibrary accountLevel={session.user?.targetLevel ?? null} />;
}
