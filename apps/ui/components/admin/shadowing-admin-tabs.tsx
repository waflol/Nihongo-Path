import Link from "next/link";

const TABS = [
  { id: "lessons", href: "/admin/shadowing", label: "Bài học" },
  { id: "playlists", href: "/admin/shadowing/playlists", label: "Playlist cộng đồng" },
] as const;

/** The two tabs of the admin "Bài shadowing" section: lessons and community playlists. */
export function ShadowingAdminTabs({ current }: { current: (typeof TABS)[number]["id"] }) {
  return (
    <nav aria-label="Mục quản trị shadowing" className="mb-5 flex flex-wrap gap-1 border-b border-[var(--border)]">
      {TABS.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          aria-current={t.id === current ? "page" : undefined}
          className={`-mb-px shrink-0 border-b-2 px-4 py-2 text-sm font-semibold ${
            t.id === current ? "border-[var(--primary)] text-[var(--primary)]" : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
