import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ShadowingPlaylistDetail } from "@/components/learn/shadowing-playlist-detail";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Shadowing — Playlist",
  robots: { index: false, follow: false },
};

type Params = { params: Promise<{ id: string }> };

/** One playlist: its videos in order. */
export default function ShadowingPlaylistPage({ params }: Params) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <Gate params={params} />
    </Suspense>
  );
}

async function Gate({ params }: Params) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const session = await getSession();
  if (!session.authenticated) redirect(`/login?from=/learn/shadowing/playlists/${id}`);
  return <ShadowingPlaylistDetail key={id} id={id} />;
}
