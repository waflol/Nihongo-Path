import Link from "next/link";
import { ShadowIcon, type ShadowIconName } from "@/components/learn/shadowing-ui";

export type ShadowingMode = "listen" | "practice" | "dictation";

const MODES: { value: ShadowingMode; label: string; icon: ShadowIconName }[] = [
  { value: "listen", label: "Nghe theo", icon: "headphones" },
  { value: "practice", label: "Luyện nói", icon: "mic" },
  { value: "dictation", label: "Chép chính tả", icon: "pen" },
];

export const shadowingMode = (raw: unknown): ShadowingMode => (raw === "practice" || raw === "dictation" ? raw : "listen");

/** The ways to work a shadowing lesson (plan-shadowing §4.3–4.4): listen along, speak sentence by sentence, or write what you hear. */
export function ShadowingModeTabs({ base, mode, list }: { base: string; mode: ShadowingMode; /** The playlist being followed. */ list?: string }) {
  const href = (value: ShadowingMode) => {
    const query = new URLSearchParams({ ...(value === "listen" ? {} : { mode: value }), ...(list ? { list } : {}) }).toString();
    return query ? `${base}?${query}` : base;
  };
  return (
    <nav aria-label="Chế độ luyện" className="mt-4 inline-flex flex-wrap gap-1 rounded-full border border-[var(--border)] bg-[var(--background-1)] p-1">
      {MODES.map((m) => (
        <Link
          key={m.value}
          href={href(m.value)}
          aria-current={mode === m.value ? "page" : undefined}
          replace
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
            mode === m.value ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm" : "text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)]"
          }`}
        >
          <ShadowIcon name={m.icon} className="mr-1.5 inline size-4 align-[-3px]" />
          {m.label}
        </Link>
      ))}
    </nav>
  );
}
