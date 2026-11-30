import Link from "next/link";

/** The two ways to work a shadowing lesson (plan-shadowing §4.3–4.4): listen along, or practise sentence by sentence. */
export function ShadowingModeTabs({ base, mode }: { base: string; mode: "listen" | "practice" }) {
  const tab = (on: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      on ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
    }`;
  return (
    <nav aria-label="Chế độ luyện" className="mt-4 inline-flex gap-1 rounded-xl border border-[var(--border)] p-1">
      <Link href={base} className={tab(mode === "listen")} aria-current={mode === "listen" ? "page" : undefined} replace>
        Nghe theo
      </Link>
      <Link href={`${base}?mode=practice`} className={tab(mode === "practice")} aria-current={mode === "practice" ? "page" : undefined} replace>
        Luyện từng câu
      </Link>
    </nav>
  );
}
