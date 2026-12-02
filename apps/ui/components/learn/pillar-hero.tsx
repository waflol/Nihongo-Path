import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

/**
 * The banner on top of a pillar's landing page: name, one line about it, the
 * main actions, and the pillar's character large behind them.
 */
export function PillarHero({
  kanji,
  color,
  eyebrow,
  title,
  desc,
  actions = [],
  children,
}: {
  kanji: string;
  /** Accent colour of the pillar. */
  color: string;
  eyebrow: string;
  title: string;
  desc: string;
  /** The first one is drawn as the primary button. */
  actions?: { href: string; label: string }[];
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
      <header
        data-frame="hero"
        style={{ "--accent": color } as CSSProperties}
        className="relative isolate flex flex-wrap items-end justify-between gap-4 overflow-hidden rounded-[2rem] border border-[color-mix(in_srgb,var(--accent)_30%,var(--border))] bg-[var(--background-1)] bg-[linear-gradient(120deg,color-mix(in_srgb,var(--accent)_22%,transparent),transparent_60%)] p-5 sm:p-7"
      >
        <span
          aria-hidden="true"
          lang="ja"
          className="pointer-events-none absolute right-4 top-1/2 -z-10 -translate-y-1/2 select-none font-serif text-[10rem] font-bold leading-none text-[var(--accent)] opacity-10 sm:right-[40%] lg:right-[22rem]"
        >
          {kanji}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-[color-mix(in_srgb,var(--accent)_75%,var(--foreground))]">{eyebrow}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-4xl">{title}</h1>
          <p className="mt-1 max-w-xl text-sm text-[var(--muted-foreground)]">{desc}</p>
          {children}
        </div>
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((action, i) => (
              <Link
                key={action.href}
                href={action.href}
                className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                  i === 0
                    ? "bg-[color-mix(in_srgb,var(--accent)_85%,black)] text-white shadow-lg hover:bg-[color-mix(in_srgb,var(--accent)_70%,black)]"
                    : "border border-[color-mix(in_srgb,var(--accent)_35%,var(--border))] bg-[color-mix(in_srgb,var(--background-1)_70%,transparent)] text-[var(--foreground)] backdrop-blur hover:border-[var(--accent)]"
                }`}
              >
                {action.label}
              </Link>
            ))}
          </div>
        )}
      </header>
    </div>
  );
}
