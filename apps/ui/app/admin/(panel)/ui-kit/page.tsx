import type { Metadata } from "next";
import Link from "next/link";
import { AUDIT, AUDIT_COMMAND, driftTotal, formatScanTime } from "@/components/admin/ui-kit/audit";
import { CopyLine } from "@/components/admin/ui-kit/code-block";
import { InlineCode } from "@/components/admin/ui-kit/inline-code";
import { KIT_ENTRIES } from "@/components/admin/ui-kit/registry";

export const metadata: Metadata = {
  title: "Tài liệu giao diện",
  description: "Component, cách dùng, set up và đồng bộ style của Nihongo Path.",
  robots: { index: false, follow: false },
};

const SECTIONS = [
  {
    href: "/admin/ui-kit/setup",
    title: "Set up",
    desc: "Token, Tailwind v4, sáng/tối, màu nhấn nằm ở đâu; dựng màn hoặc dự án mới từ bộ này; thêm component vào tài liệu.",
  },
  {
    href: "/admin/ui-kit/tokens",
    title: "Nền tảng",
    desc: "Màu đọc trực tiếp từ theme.css, độ tương phản, chữ, bo góc, khung trang, chuyển động.",
  },
  {
    href: "/admin/ui-kit/components",
    title: "Component",
    desc: "Từng component: xem trực tiếp, props, đoạn code mẫu, số chỗ đang dùng.",
  },
  {
    href: "/admin/ui-kit/sync",
    title: "Đồng bộ style",
    desc: "Chỗ nào còn lệch chuẩn (màu viết cứng, nút viết tay, hộp thoại tự cài…), theo từng file.",
  },
];

const RULES = [
  "Màu luôn lấy từ token CSS (`var(--primary)`, `var(--muted-foreground)`…), không viết mã hex hay class màu Tailwind (`text-emerald-600`).",
  "Chữ trên nền primary dùng `text-[var(--primary-foreground)]`, không `text-white`.",
  "Dark mode đi theo `data-theme` trên <html>; không dùng `prefers-color-scheme` trong component.",
  "Xoá / đặt lại phải hỏi qua `useConfirm` (ConfirmDialog), không dùng `window.confirm`.",
  "Chữ tiếng Nhật có furigana dùng `JaMarkup` / `Furigana`; không in chuỗi thô có `[…]`, `{…}`.",
  "Icon lấy từ `Icon` (components/learn/icons.tsx); nút chỉ có icon phải có `aria-label`.",
  "Mọi phần tử bấm được có `focus-visible:outline-[var(--primary-focus)]`; ô nhập trên điện thoại ≥ 16px (đã đặt trong globals.css).",
  "Hiệu ứng chuyển động phải tắt được khi bật `prefers-reduced-motion`.",
];

/** UI docs landing: what is here + where the sync stands (from the last audit snapshot). */
export default function UiKitOverviewPage() {
  const primary = AUDIT.metrics.find((m) => m.id === "primary-button");
  const stats = [
    {
      label: "Component có tài liệu",
      value: `${AUDIT.coverage.documented}/${AUDIT.coverage.exportedComponents}`,
      note: `${KIT_ENTRIES.length} mục trong danh mục`,
    },
    { label: "Chỗ lệch style", value: driftTotal().toLocaleString("vi-VN"), note: `${AUDIT.metrics.length} loại lệch được theo dõi` },
    { label: "Nút chính viết tay", value: String(primary?.total ?? 0), note: `ở ${primary?.fileCount ?? 0} file` },
    { label: "Lần quét gần nhất", value: formatScanTime(AUDIT.generatedAt), note: `commit ${AUDIT.commit || "?"} · ${AUDIT.scannedFiles} file` },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Tài liệu giao diện</h1>
      <p className="mt-1 max-w-3xl text-sm text-[var(--muted-foreground)]">
        Một chỗ để tra component đang dùng trên Nihongo Path, cách dùng, cách set up, và theo dõi việc đồng bộ style. Số liệu lấy
        từ lần quét code gần nhất; quét lại bằng lệnh dưới rồi commit file kết quả.
      </p>
      <div className="mt-3">
        <CopyLine text={AUDIT_COMMAND} />
      </div>

      <dl className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5">
            <dt className="text-xs font-medium uppercase tracking-wide text-[var(--muted-foreground)]">{s.label}</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--foreground)]">{s.value}</dd>
            <dd className="mt-0.5 text-xs text-[var(--muted-foreground)]">{s.note}</dd>
          </div>
        ))}
      </dl>

      {AUDIT.registry.problems.length > 0 && (
        <p className="mt-4 rounded-xl border border-[color-mix(in_srgb,var(--destructive)_35%,var(--border))] bg-[color-mix(in_srgb,var(--destructive)_8%,transparent)] px-4 py-3 text-sm text-[var(--foreground)]">
          Danh mục đang lệch với code ({AUDIT.registry.problems.length} mục) — xem trang Đồng bộ style.
        </p>
      )}

      <h2 className="mt-10 text-sm font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Các mục</h2>
      <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {SECTIONS.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className="group block h-full rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5 transition-colors hover:border-[color-mix(in_srgb,var(--primary)_45%,var(--border))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]"
            >
              <span className="flex items-center justify-between gap-2 text-base font-semibold text-[var(--foreground)]">
                {s.title}
                <span aria-hidden="true" className="text-[var(--muted-foreground)] transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </span>
              <span className="mt-1 block text-sm text-[var(--muted-foreground)]">{s.desc}</span>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-sm font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">Quy tắc chung</h2>
      <ol className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-2">
        {RULES.map((r, i) => (
          <li key={r} className="flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--background-1)] p-3 text-sm text-[var(--foreground)]">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-xs font-semibold text-[var(--primary)]">
              {i + 1}
            </span>
            <span>
              <InlineCode text={r} />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
