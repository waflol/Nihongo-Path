import { Fragment } from "react";

/** Render `backtick` spans of a docs string as <code> (the only markup the docs texts use). */
export function InlineCode({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/g).map((part, i) =>
        part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
          <code key={i} className="rounded bg-[var(--surface-1)] px-1 py-0.5 font-mono text-[0.85em] text-[var(--foreground)]">
            {part.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
