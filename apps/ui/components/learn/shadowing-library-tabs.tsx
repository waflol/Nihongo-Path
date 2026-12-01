import Link from "next/link";

const SHELVES = [
  { value: "library", href: "/learn/shadowing", label: "Kho video" },
  { value: "playlists", href: "/learn/shadowing/playlists", label: "Playlist" },
  { value: "mine", href: "/learn/shadowing/mine", label: "Video của tôi" },
] as const;

export type LibraryShelf = (typeof SHELVES)[number]["value"];

/** The shelves: videos the admins publish, playlists, and the learner's own videos. */
export function LibraryTabs({ current }: { current: LibraryShelf }) {
  return (
    <nav aria-label="Kho video" className="inline-flex flex-wrap gap-1 rounded-full border border-[var(--border)] bg-[var(--background-1)] p-1">
      {SHELVES.map((s) => (
        <Link
          key={s.value}
          href={s.href}
          aria-current={current === s.value ? "page" : undefined}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
            current === s.value ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm" : "text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
          }`}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
