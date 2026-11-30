"use client";

import { useState } from "react";
import type { AuditMetric, AuditSnapshot } from "./audit";
import { CopyLine } from "./code-block";
import { InlineCode } from "./inline-code";

function Progress({ total, max }: { total: number; max: number }) {
  // Bar shows what is left: full = as far from synced as the worst metric.
  const pct = max > 0 ? Math.round((total / max) * 100) : 0;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]" aria-hidden="true">
      <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${pct}%` }} />
    </div>
  );
}

function MetricCard({ m, max, fileFilter }: { m: AuditMetric; max: number; fileFilter: string }) {
  const [open, setOpen] = useState(false);
  const files = fileFilter ? m.files.filter((f) => f.file.toLowerCase().includes(fileFilter)) : m.files;
  const done = m.total <= m.target;
  const LIMIT = 12;
  const visible = open ? files : files.slice(0, LIMIT);

  return (
    <article id={m.id} className="scroll-mt-24 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-[var(--foreground)]">{m.label}</h2>
          <p className="mt-0.5 text-sm text-[var(--muted-foreground)]">
            <InlineCode text={m.why} />
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold tabular-nums text-[var(--foreground)]">{m.total}</p>
          <p className="text-xs text-[var(--muted-foreground)]">
            chỗ / {m.fileCount} file · mục tiêu {m.target}
          </p>
        </div>
      </header>
      <div className="mt-3">
        <Progress total={m.total} max={max} />
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
        <div className="rounded-xl bg-[var(--surface)] p-3">
          <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Chuẩn</dt>
          <dd className="mt-1 break-words text-[var(--foreground)]">
            <InlineCode text={m.standard} />
          </dd>
        </div>
        <div className="rounded-xl bg-[var(--surface)] p-3">
          <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Cách sửa · {m.ticket}</dt>
          <dd className="mt-1 text-[var(--foreground)]">
            <InlineCode text={m.fix} />
          </dd>
        </div>
      </dl>

      {done ? (
        <p className="mt-4 rounded-xl bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] px-3 py-2 text-sm font-medium text-[var(--primary)]">
          Đã đồng bộ.
        </p>
      ) : (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
            File còn lệch {fileFilter && `(lọc: ${files.length}/${m.files.length})`}
          </p>
          <ul className="mt-2 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
            {visible.map((f) => (
              <li key={f.file} className="flex items-center justify-between gap-3 px-3 py-1.5">
                <code className="min-w-0 truncate font-mono text-xs text-[var(--foreground)]" title={f.file}>
                  {f.file}
                </code>
                <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--muted-foreground)]">{f.count}</span>
              </li>
            ))}
            {visible.length === 0 && <li className="px-3 py-2 text-xs text-[var(--muted-foreground)]">Không file nào khớp bộ lọc.</li>}
          </ul>
          {files.length > LIMIT && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="mt-2 text-xs font-medium text-[var(--primary)] hover:underline"
            >
              {open ? "Thu gọn" : `Xem cả ${files.length} file`}
            </button>
          )}
        </div>
      )}

      {m.allow.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-[var(--muted-foreground)]">
            {m.allow.length} file được phép (không tính vào tổng)
          </summary>
          <ul className="mt-2 space-y-1">
            {m.allow.map((a) => (
              <li key={a.file} className="text-xs text-[var(--muted-foreground)]">
                <code className="font-mono text-[var(--foreground)]">{a.file}</code> ({a.count}) — {a.reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

/** "Đồng bộ style" (NP-120): drift per metric and per file, from the last audit snapshot. */
export function SyncTracker({
  audit,
  scannedAt,
  auditCommand,
  checkCommand,
}: {
  audit: AuditSnapshot;
  /** Pre-formatted on the server: Intl output may differ between Node and the browser. */
  scannedAt: string;
  auditCommand: string;
  checkCommand: string;
}) {
  const [filter, setFilter] = useState("");
  const f = filter.trim().toLowerCase();
  const max = Math.max(1, ...audit.metrics.map((m) => m.total));
  const radius = Object.entries(audit.primaryButtonRadius).sort((a, b) => b[1] - a[1]);
  const radiusTotal = radius.reduce((s, [, n]) => s + n, 0);
  const undocumented = f ? audit.coverage.undocumented.filter((u) => u.file.toLowerCase().includes(f) || u.name.toLowerCase().includes(f)) : audit.coverage.undocumented;
  const reusable = undocumented.filter((u) => u.importCount >= 2);
  const single = undocumented.filter((u) => u.importCount < 2);

  return (
    <div>
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4 text-sm text-[var(--muted-foreground)]">
        <p>
          Quét lúc <span className="font-medium text-[var(--foreground)]">{scannedAt}</span>{" "}
          · commit <code className="font-mono text-xs">{audit.commit || "?"}</code> · {audit.scannedFiles} file trong <code className="font-mono text-xs">app/</code>,{" "}
          <code className="font-mono text-xs">components/</code>, <code className="font-mono text-xs">lib/</code> (bỏ qua <code className="font-mono text-xs">reactbits/</code>,{" "}
          <code className="font-mono text-xs">ui-kit/</code>, <code className="font-mono text-xs">components/ui/</code>).
        </p>
        <p className="mt-2">
          Quy trình: khi đã mở một file để sửa thì đưa phần style lệch trong file đó về chuẩn, quét lại, commit cả <code className="font-mono text-xs">audit.generated.json</code>. Không sửa hàng loạt file đang có thay đổi dở của người khác.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <CopyLine text={auditCommand} />
          <CopyLine text={checkCommand} />
        </div>
      </div>

      {audit.registry.problems.length > 0 && (
        <div className="mt-4 rounded-2xl border border-[color-mix(in_srgb,var(--destructive)_35%,var(--border))] bg-[color-mix(in_srgb,var(--destructive)_8%,transparent)] p-4">
          <p className="text-sm font-semibold text-[var(--foreground)]">Danh mục lệch với code</p>
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-[var(--foreground)]">
            {audit.registry.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {audit.metrics.map((m) => (
          <a
            key={m.id}
            href={`#${m.id}`}
            className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-3 transition-colors hover:border-[color-mix(in_srgb,var(--primary)_45%,var(--border))]"
          >
            <span className="block text-xs text-[var(--muted-foreground)]">{m.label}</span>
            <span className="mt-1 block text-xl font-bold tabular-nums text-[var(--foreground)]">{m.total}</span>
          </a>
        ))}
      </div>

      <label className="mt-6 block max-w-md">
        <span className="text-xs font-medium text-[var(--muted-foreground)]">Lọc theo file (ví dụ: kanji, admin/, learn/exam)</span>
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Đường dẫn file…"
          className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]"
        />
      </label>

      <div className="mt-4 space-y-4">
        {audit.metrics.map((m) => (
          <MetricCard key={m.id} m={m} max={max} fileFilter={f} />
        ))}
      </div>

      <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)]">Bo góc của nút chính hiện có</h2>
        <p className="mt-0.5 text-sm text-[var(--muted-foreground)]">
          Chuẩn chọn theo kiểu dùng nhiều nhất: <code className="font-mono text-xs">rounded-lg</code> cho nút thường,{" "}
          <code className="font-mono text-xs">rounded-xl</code> cho nút to cả hàng, <code className="font-mono text-xs">rounded-full</code> cho pill.
        </p>
        <ul className="mt-3 space-y-2">
          {radius.map(([r, n]) => (
            <li key={r} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-sm">
              <code className="font-mono text-xs text-[var(--foreground)]">{r}</code>
              <Progress total={n} max={radiusTotal} />
              <span className="text-right font-mono text-xs tabular-nums text-[var(--muted-foreground)]">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)]">
          Component chưa có tài liệu ({audit.coverage.undocumented.length}/{audit.coverage.exportedComponents})
        </h2>
        <p className="mt-0.5 text-sm text-[var(--muted-foreground)]">
          Component export trong <code className="font-mono text-xs">components/</code> chưa có mục trong registry. Ưu tiên cái được dùng ở từ 2 file trở lên; phần lớn còn lại là màn hình (console) chỉ dùng một lần.
        </p>
        <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Dùng ở ≥ 2 file ({reusable.length})</h3>
        <ul className="mt-2 grid grid-cols-1 gap-1.5 md:grid-cols-2">
          {reusable.map((u) => (
            <li key={`${u.file}#${u.name}`} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] px-3 py-1.5">
              <span className="min-w-0">
                <span className="block text-sm font-medium text-[var(--foreground)]">{u.name}</span>
                <code className="block truncate font-mono text-[11px] text-[var(--muted-foreground)]">{u.file}</code>
              </span>
              <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--muted-foreground)]">{u.importCount} file</span>
            </li>
          ))}
        </ul>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-[var(--muted-foreground)]">Dùng ở 0–1 file ({single.length})</summary>
          <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-0.5 md:grid-cols-2">
            {single.map((u) => (
              <li key={`${u.file}#${u.name}`} className="truncate text-xs text-[var(--muted-foreground)]">
                <span className="text-[var(--foreground)]">{u.name}</span> · <code className="font-mono">{u.file}</code>
                {u.importCount === 0 && " · chưa dùng"}
              </li>
            ))}
          </ul>
        </details>
      </section>
    </div>
  );
}
