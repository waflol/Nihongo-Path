"use client";

import { KanjiDetail } from "./kanji-detail";

/** Right-hand drawer with one kanji's full details (Esc, ✕ or a backdrop click closes it). */
export function KanjiDrawer({ char, onClose }: { char: string | null; onClose: () => void }) {
  if (!char) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết chữ ${char}`}
    >
      <div className="flex h-full w-full max-w-3xl flex-col bg-[var(--background)] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-3">
          <span className="rounded-full bg-[var(--layer-hover)] px-2 py-0.5 text-xs font-medium text-[var(--muted-foreground)]">Chữ Hán</span>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--foreground)] hover:bg-[var(--layer-hover)]"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <KanjiDetail char={char} embedded />
        </div>
      </div>
    </div>
  );
}
