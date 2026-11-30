"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Copy text to the clipboard. `navigator.clipboard` only exists on secure
 * origins; the VPS is also opened over plain http://IP:3001, so fall back to
 * a hidden textarea + execCommand there.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (window.isSecureContext && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

/** Small "Sao chép" button that says "Đã sao chép" for a moment. */
export function CopyButton({ text, label = "Sao chép", className = "" }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function onCopy() {
    const ok = await copyText(text);
    setState(ok ? "ok" : "fail");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 1600);
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      className={
        "rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs font-medium text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)] " +
        className
      }
    >
      <span aria-live="polite">{state === "ok" ? "Đã sao chép" : state === "fail" ? "Không sao chép được" : label}</span>
    </button>
  );
}

/** Code sample with a copy button. No syntax highlighter on purpose (no extra dependency). */
export function CodeBlock({ code, title, className = "" }: { code: string; title?: string; className?: string }) {
  return (
    <div className={"overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] " + className}>
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-1.5">
        <span className="truncate font-mono text-xs text-[var(--muted-foreground)]">{title ?? "tsx"}</span>
        <CopyButton text={code} />
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[13px] leading-6 text-[var(--foreground)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/** One-line command / path with a copy button. */
export function CopyLine({ text }: { text: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1 pl-3 pr-1">
      <code className="truncate font-mono text-xs text-[var(--foreground)]">{text}</code>
      <CopyButton text={text} />
    </span>
  );
}
