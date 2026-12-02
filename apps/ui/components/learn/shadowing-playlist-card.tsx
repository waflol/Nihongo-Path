import Link from "next/link";
import { ShadowIcon } from "@/components/learn/shadowing-ui";
import type { Playlist } from "@/components/learn/shadowing-types";

/** A playlist in the grid: a stack of cards with the first video on top and the number of videos. */
export function PlaylistCard({ playlist }: { playlist: Playlist }) {
  return (
    <Link href={`/learn/shadowing/playlists/${playlist._id}`} className="group block">
      <span className="relative block pt-3">
        <span aria-hidden="true" className="absolute inset-x-6 top-0 h-6 rounded-t-2xl bg-[var(--primary)] opacity-25" />
        <span aria-hidden="true" className="absolute inset-x-3 top-1.5 h-6 rounded-t-2xl bg-[var(--primary)] opacity-45" />
        <span className="relative block aspect-video overflow-hidden rounded-2xl bg-slate-900 shadow-lg">
          {playlist.cover ? (
            // YouTube's own thumbnail, shown from YouTube like the video itself.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`https://i.ytimg.com/vi/${playlist.cover}/mqdefault.jpg`} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-105" />
          ) : (
            <span aria-hidden="true" className="flex size-full items-center justify-center bg-gradient-to-br from-slate-700 to-slate-950 text-white/70">
              <ShadowIcon name="list" className="size-12" />
            </span>
          )}
          <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-lg bg-black/75 px-2 py-0.5 text-[11px] font-medium text-white">
            <ShadowIcon name="list" className="size-3" />
            {playlist.count} video
          </span>
        </span>
      </span>
      <span className="mt-3 line-clamp-2 block font-semibold leading-snug text-[var(--foreground)] group-hover:text-[var(--primary)]">{playlist.title}</span>
      {playlist.description && <span className="mt-1 line-clamp-2 block text-xs text-[var(--muted-foreground)]">{playlist.description}</span>}
    </Link>
  );
}

/** A playlist as a wide row: small cover, title and number of videos. Reads well even when there are only one or two. */
export function PlaylistRow({ playlist }: { playlist: Playlist }) {
  return (
    <Link
      href={`/learn/shadowing/playlists/${playlist._id}`}
      className="group flex h-full items-center gap-4 rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-3 transition hover:-translate-y-0.5 hover:border-[var(--primary)] hover:shadow-xl"
    >
      <span className="relative block aspect-video w-32 shrink-0 overflow-hidden rounded-2xl bg-slate-900 sm:w-40">
        {playlist.cover ? (
          // YouTube's own thumbnail, shown from YouTube like the video itself.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`https://i.ytimg.com/vi/${playlist.cover}/mqdefault.jpg`} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-105" />
        ) : (
          <span aria-hidden="true" className="flex size-full items-center justify-center bg-gradient-to-br from-slate-700 to-slate-950 text-white/70">
            <ShadowIcon name="list" className="size-8" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block font-bold leading-snug text-[var(--foreground)] group-hover:text-[var(--primary)]">{playlist.title}</span>
        {playlist.description && <span className="mt-1 line-clamp-1 block text-xs text-[var(--muted-foreground)]">{playlist.description}</span>}
        <span className="mt-2 flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
          <ShadowIcon name="list" className="size-3.5" />
          {playlist.count} video
        </span>
      </span>
      <span aria-hidden="true" className="mr-1 flex size-10 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-[var(--primary)] transition group-hover:bg-[var(--primary)] group-hover:text-[var(--primary-foreground)]">
        <ShadowIcon name="play" className="size-4" />
      </span>
    </Link>
  );
}
