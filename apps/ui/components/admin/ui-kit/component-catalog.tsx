"use client";

import { useMemo, useState } from "react";
import type { AuditComponent } from "./audit";
import { CodeBlock, CopyLine } from "./code-block";
import { DEMOS } from "./demos";
import { InlineCode } from "./inline-code";
import { KIT_GROUPS, type KitEntry, type KitGroup } from "./registry";

const WIDTHS = [
  { id: "full", label: "Đầy đủ", max: undefined },
  { id: "768", label: "768 px", max: 768 },
  { id: "375", label: "375 px", max: 375 },
] as const;

const pill = (active: boolean) =>
  "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)] " +
  (active
    ? "border-[color-mix(in_srgb,var(--primary)_45%,transparent)] bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary)]"
    : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]");

function UsedBy({ audit }: { audit?: AuditComponent }) {
  if (!audit) return <span className="text-xs text-[var(--muted-foreground)]">Chưa quét</span>;
  if (audit.importCount === 0) {
    return (
      <span className="rounded-full bg-[var(--surface-1)] px-2 py-0.5 text-xs font-medium text-[var(--muted-foreground)]">Chưa dùng ở đâu</span>
    );
  }
  return (
    <details className="group">
      <summary className="cursor-pointer list-none rounded-full bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] px-2 py-0.5 text-xs font-medium text-[var(--primary)]">
        Dùng ở {audit.importCount} file <span aria-hidden="true">▾</span>
      </summary>
      <ul className="mt-2 space-y-0.5">
        {audit.importers.map((f) => (
          <li key={f}>
            <code className="font-mono text-[11px] text-[var(--muted-foreground)]">{f}</code>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Entry({ entry, audit, previewMax }: { entry: KitEntry; audit?: AuditComponent; previewMax?: number }) {
  const Demo = entry.demo ? DEMOS[entry.id] : undefined;
  const group = KIT_GROUPS.find((g) => g.id === entry.group);
  return (
    <article id={entry.id} className="scroll-mt-24 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--muted-foreground)]">{group?.label}</p>
          <h2 className="text-lg font-semibold text-[var(--foreground)]">
            <a href={`#${entry.id}`} className="hover:underline">
              {entry.name}
            </a>
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {audit && !audit.ok && (
            <span className="rounded-full bg-[color-mix(in_srgb,var(--destructive)_14%,transparent)] px-2 py-0.5 text-xs font-semibold text-[var(--destructive)]">
              Lệch code: thiếu {audit.missing.join(", ") || "file"}
            </span>
          )}
          <UsedBy audit={audit} />
        </div>
      </header>

      <p className="mt-2 text-sm text-[var(--foreground)]">
        <InlineCode text={entry.summary} />
      </p>
      <div className="mt-2">
        <CopyLine text={entry.file} />
      </div>

      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Xem trực tiếp</p>
        {Demo ? (
          <div
            className="mt-2 overflow-x-auto rounded-xl border border-dashed border-[var(--border)] bg-[var(--background)] p-4"
            style={previewMax ? { maxWidth: previewMax } : undefined}
          >
            <Demo />
          </div>
        ) : (
          <p className="mt-2 rounded-xl border border-dashed border-[var(--border)] px-4 py-3 text-sm text-[var(--muted-foreground)]">
            <span className="font-medium text-[var(--foreground)]">Gắn dữ liệu — không demo ở đây.</span>{" "}
            <InlineCode text={entry.dataBound ?? "Chưa có demo."} />
          </p>
        )}
      </div>

      {entry.props && entry.props.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Props</p>
          <div className="mt-2 overflow-x-auto rounded-xl border border-[var(--border)]">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="bg-[var(--background-2)] text-xs text-[var(--muted-foreground)]">
                <tr>
                  <th className="px-3 py-1.5 font-medium">Tên</th>
                  <th className="px-3 py-1.5 font-medium">Kiểu</th>
                  <th className="px-3 py-1.5 font-medium">Mặc định</th>
                  <th className="px-3 py-1.5 font-medium">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {entry.props.map((p) => (
                  <tr key={p.name} className="border-t border-[var(--border)] align-top">
                    <td className="px-3 py-1.5">
                      <code className="font-mono text-xs font-semibold text-[var(--foreground)]">{p.name}</code>
                    </td>
                    <td className="px-3 py-1.5">
                      <code className="font-mono text-xs text-[var(--muted-foreground)]">{p.type}</code>
                    </td>
                    <td className="px-3 py-1.5">
                      <code className="font-mono text-xs text-[var(--muted-foreground)]">{p.def ?? "—"}</code>
                    </td>
                    <td className="px-3 py-1.5 text-xs text-[var(--muted-foreground)]">{p.note ? <InlineCode text={p.note} /> : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Cách dùng</p>
        <CodeBlock className="mt-2" code={entry.usage} />
      </div>

      {entry.notes && entry.notes.length > 0 && (
        <ul className="mt-4 space-y-1 text-sm text-[var(--muted-foreground)]">
          {entry.notes.map((n) => (
            <li key={n} className="flex gap-2">
              <span aria-hidden="true" className="text-[var(--primary)]">
                •
              </span>
              <span>
                <InlineCode text={n} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

/** Searchable list of the documented components (NP-118). */
export function ComponentCatalog({ entries, audit }: { entries: KitEntry[]; audit: AuditComponent[] }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<KitGroup | "all">("all");
  const [width, setWidth] = useState<(typeof WIDTHS)[number]["id"]>("full");
  const byId = useMemo(() => new Map(audit.map((a) => [a.id, a])), [audit]);

  const q = query.trim().toLowerCase();
  const shown = entries.filter(
    (e) =>
      (group === "all" || e.group === group) &&
      (!q || e.name.toLowerCase().includes(q) || e.file.toLowerCase().includes(q) || e.summary.toLowerCase().includes(q)),
  );
  const previewMax = WIDTHS.find((w) => w.id === width)?.max;

  return (
    <div>
      <div className="sticky top-16 z-10 -mx-4 border-b border-[var(--border)] bg-[var(--background)] px-4 py-3 sm:mx-0 sm:rounded-2xl sm:border sm:bg-[var(--background-1)]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="flex-1">
            <span className="sr-only">Tìm component</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên, file, mô tả…"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]"
            />
          </label>
          <div className="flex gap-1.5 overflow-x-auto" role="group" aria-label="Lọc theo nhóm">
            <button type="button" aria-pressed={group === "all"} onClick={() => setGroup("all")} className={pill(group === "all")}>
              Tất cả ({entries.length})
            </button>
            {KIT_GROUPS.map((g) => (
              <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)} className={pill(group === g.id)} title={g.desc}>
                {g.label} ({entries.filter((e) => e.group === g.id).length})
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Độ rộng khung xem">
          <span className="text-xs text-[var(--muted-foreground)]">Khung xem:</span>
          {WIDTHS.map((w) => (
            <button key={w.id} type="button" aria-pressed={width === w.id} onClick={() => setWidth(w.id)} className={pill(width === w.id)}>
              {w.label}
            </button>
          ))}
          <span className="text-xs text-[var(--muted-foreground)]">
            Chỉ thu hẹp khung; breakpoint <code className="font-mono">sm:</code>/<code className="font-mono">md:</code> theo cửa sổ, kiểm điện thoại thật bằng DevTools.
          </span>
        </div>
      </div>

      <p className="mt-4 text-xs text-[var(--muted-foreground)]">
        {shown.length} mục · “Dùng ở N file” lấy từ lần quét gần nhất.
      </p>

      <div className="mt-3 space-y-4">
        {shown.map((e) => (
          <Entry key={e.id} entry={e} audit={byId.get(e.id)} previewMax={previewMax} />
        ))}
        {shown.length === 0 && (
          <p className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-sm text-[var(--muted-foreground)]">
            Không có component nào khớp.
          </p>
        )}
      </div>
    </div>
  );
}
