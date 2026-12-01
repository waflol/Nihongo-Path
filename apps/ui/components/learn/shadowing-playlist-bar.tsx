import Link from "next/link";
import { ShadowIcon } from "@/components/learn/shadowing-ui";
import type { PlaylistDetail } from "@/components/learn/shadowing-types";

/** While following a playlist: where I am in it, and the videos before and after. */
export function PlaylistBar({ playlist, lessonId, mode }: { playlist: PlaylistDetail; lessonId: string; mode: string }) {
  const at = playlist.lessons.findIndex((l) => l._id === lessonId);
  const arrow = (offset: -1 | 1) => {
    const lesson = playlist.lessons[at + offset];
    const label = offset < 0 ? "Video trước" : "Video tiếp theo";
    const look = "flex size-8 items-center justify-center rounded-full";
    const icon = <ShadowIcon name={offset < 0 ? "prev" : "next"} className="size-3.5" />;
    if (!lesson) return <span aria-hidden="true" className={`${look} opacity-30`}>{icon}</span>;
    const query = new URLSearchParams({ list: playlist._id, ...(mode === "listen" ? {} : { mode }) });
    return (
      <Link href={`/learn/shadowing/${lesson._id}?${query}`} aria-label={`${label}: ${lesson.title}`} title={lesson.title} className={`${look} hover:bg-[var(--layer-hover)] hover:text-[var(--primary)]`}>
        {icon}
      </Link>
    );
  };
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--background-1)] p-1 text-[var(--foreground)]">
      {arrow(-1)}
      <Link href={`/learn/shadowing/playlists/${playlist._id}`} title={playlist.title} className="flex max-w-48 items-center gap-1.5 px-1 text-xs font-semibold hover:text-[var(--primary)]">
        <span className="truncate">{playlist.title}</span>
        <span className="shrink-0 tabular-nums text-[var(--muted-foreground)]">{at + 1}/{playlist.lessons.length}</span>
      </Link>
      {arrow(1)}
    </div>
  );
}
