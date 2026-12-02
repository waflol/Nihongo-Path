"use client";

import { useEffect, useState, type FormEvent } from "react";
import { IconButton } from "@/components/admin/icon-button";
import { useConfirm } from "@/components/learn/use-confirm";
import { LEVELS } from "@/lib/grammar-catalog";

export interface GrammarGroup {
  _id: string;
  level: string;
  no: number;
  vi: string;
  ja?: string;
}

const input =
  "block w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--primary-focus)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-focus)]";
const button = "rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-50";

/** Add, rename and delete the numbered groups a level's grammar points are sorted into. */
export function GrammarGroupsPanel() {
  const { confirm, dialog } = useConfirm();
  const [groups, setGroups] = useState<GrammarGroup[] | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/admin/content/grammar-groups", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<GrammarGroup[]>) : null))
      .catch(() => null)
      .then((d) => {
        if (cancelled) return;
        if (d) setGroups(d);
        else setError("Không tải được danh sách");
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  async function call(url: string, method: string, body?: unknown): Promise<boolean> {
    setError("");
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    if (!res?.ok) {
      const msg = (await res?.json().catch(() => null)) as { message?: string | string[] } | null;
      setError([msg?.message].flat().filter(Boolean).join(", ") || "Không thực hiện được");
      return false;
    }
    setVersion((v) => v + 1);
    return true;
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      {dialog}
      {error && (
        <p role="alert" className="rounded-lg bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c] lg:col-span-2">
          {error}
        </p>
      )}
      {LEVELS.map((level) => (
        <LevelSection
          key={level.id}
          level={level.id}
          rows={groups ? groups.filter((g) => g.level === level.id) : null}
          onAdd={(vi, ja) => call("/api/admin/content/grammar-groups", "POST", { level: level.id, vi, ja })}
          onSave={(id, vi, ja) => call(`/api/admin/content/grammar-groups/${id}`, "PATCH", { vi, ja })}
          onDelete={async (row) => {
            if (await confirm({ title: `Xoá nhóm "${row.no}. ${row.vi}"?`, message: "Các mẫu thuộc nhóm này sẽ không còn nhóm.", confirmLabel: "Xoá" })) {
              await call(`/api/admin/content/grammar-groups/${row._id}`, "DELETE");
            }
          }}
        />
      ))}
    </div>
  );
}

function LevelSection({
  level,
  rows,
  onAdd,
  onSave,
  onDelete,
}: {
  level: string;
  rows: GrammarGroup[] | null;
  onAdd: (vi: string, ja: string) => Promise<boolean>;
  onSave: (id: string, vi: string, ja: string) => Promise<boolean>;
  onDelete: (row: GrammarGroup) => Promise<void>;
}) {
  const [vi, setVi] = useState("");
  const [ja, setJa] = useState("");
  const [editing, setEditing] = useState<{ id: string; vi: string; ja: string } | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (vi.trim() && (await onAdd(vi.trim(), ja.trim()))) {
      setVi("");
      setJa("");
    }
  }

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5">
      <h2 className="text-sm font-semibold text-[var(--foreground)]">{level}</h2>
      <form onSubmit={add} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-40 flex-1 text-sm">
          <span className="text-[var(--muted-foreground)]">Tên nhóm (Việt)</span>
          <input value={vi} onChange={(e) => setVi(e.target.value)} className={`mt-1 ${input}`} />
        </label>
        <label className="w-36 text-sm">
          <span className="text-[var(--muted-foreground)]">Tên nhóm (Nhật)</span>
          <input value={ja} onChange={(e) => setJa(e.target.value)} className={`mt-1 ${input}`} />
        </label>
        <button type="submit" disabled={!vi.trim()} className={button}>
          Thêm
        </button>
      </form>
      <ul className="mt-4 divide-y divide-[var(--border)]">
        {rows === null && <li className="py-2 text-sm text-[var(--muted-foreground)]">Đang tải…</li>}
        {rows?.length === 0 && <li className="py-2 text-sm text-[var(--muted-foreground)]">Chưa có nhóm.</li>}
        {rows?.map((row) => (
          <li key={row._id} className="flex items-center gap-2 py-2 text-sm">
            <span className="w-6 shrink-0 text-[var(--muted-foreground)]">{row.no}.</span>
            {editing?.id === row._id ? (
              <>
                <input aria-label="Tên Việt" value={editing.vi} onChange={(e) => setEditing({ ...editing, vi: e.target.value })} className={input} />
                <input aria-label="Tên Nhật" value={editing.ja} onChange={(e) => setEditing({ ...editing, ja: e.target.value })} className={`${input} w-32`} />
                <button
                  type="button"
                  disabled={!editing.vi.trim()}
                  onClick={async () => {
                    if (await onSave(row._id, editing.vi.trim(), editing.ja.trim())) setEditing(null);
                  }}
                  className={button}
                >
                  Lưu
                </button>
                <button type="button" onClick={() => setEditing(null)} className={button}>
                  Huỷ
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 text-[var(--foreground)]">{row.vi}</span>
                <span lang="ja" className="text-[var(--muted-foreground)]">{row.ja}</span>
                <IconButton label="Sửa" onClick={() => setEditing({ id: row._id, vi: row.vi, ja: row.ja ?? "" })}>
                  <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                </IconButton>
                <IconButton label="Xoá" tone="danger" onClick={() => void onDelete(row)}>
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                </IconButton>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
