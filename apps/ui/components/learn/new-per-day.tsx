"use client";

import { useEffect, useState } from "react";
import { PILLAR_NOUN, type PillarId } from "@/components/learn/pillar-nav";

/** Daily new-card limit of one pillar, shown on that pillar's own page. */
export function NewPerDay({ pillar, className = "" }: { pillar: PillarId; className?: string }) {
  const noun = PILLAR_NOUN[pillar];
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/srs/stats?range=week&offset=0&pillar=${pillar}`, { cache: "no-store", signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<{ newPerDay: number }>) : null))
      .then((d) => d && setValue(String(d.newPerDay)))
      .catch(() => {});
    return () => controller.abort();
  }, [pillar]);

  async function save() {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n) || n < 1 || n > 500) {
      setMsg("Nhập số từ 1 đến 500");
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/srs/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newCardsPerDayByPillar: { [pillar]: n } }),
      });
      setMsg(res.ok ? "Đã lưu" : "Không lưu được");
    } catch {
      setMsg("Không lưu được");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={"mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 pt-4 sm:px-6 " + className}>
      <label htmlFor={`new-per-day-${pillar}`} className="text-sm font-medium text-[var(--foreground)]">
        Số {noun} mới mỗi ngày
      </label>
      <input
        id={`new-per-day-${pillar}`}
        type="number"
        min={1}
        max={500}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-20 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-sm text-[var(--foreground)]"
      />
      <button
        type="button"
        onClick={() => void save()}
        disabled={saving || !value}
        className="rounded-lg bg-[var(--foreground)] px-3 py-1.5 text-sm font-medium text-[var(--background)] disabled:opacity-50"
      >
        Lưu
      </button>
      {msg && <span className="text-xs text-[var(--muted-foreground)]">{msg}</span>}
    </div>
  );
}
