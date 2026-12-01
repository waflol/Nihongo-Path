import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShadowingPlaylists } from "@/components/learn/shadowing-playlists";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Shadowing — Playlist",
  robots: { index: false, follow: false },
};

/** Playlists: the public ones and my own. */
export default function ShadowingPlaylistsPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const session = await getSession();
  if (!session.authenticated) redirect("/login?from=/learn/shadowing/playlists");
  return <ShadowingPlaylists />;
}
