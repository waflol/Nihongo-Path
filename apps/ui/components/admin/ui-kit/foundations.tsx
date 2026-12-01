"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ACCENTS, AccentPicker, ThemeToggle } from "@/components/theme-toggle";
import { CopyButton } from "./code-block";

/**
 * Nền tảng (NP-117): every value is read live from the CSS custom properties
 * in app/themes/theme.css, so the page cannot drift from the real tokens and
 * follows the light/dark switch and the accent picker.
 */

const SCALE = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"].map((s) => `--primary-${s}`);

const SEMANTIC: { title: string; tokens: { name: string; use: string }[] }[] = [
  {
    title: "Thương hiệu",
    tokens: [
      { name: "--primary", use: "Nút chính, link, trạng thái đang chọn" },
      { name: "--primary-hover", use: "Hover của nút chính" },
      { name: "--primary-foreground", use: "Chữ trên nền primary (không dùng text-white)" },
      { name: "--primary-focus", use: "Viền focus-visible" },
    ],
  },
  {
    title: "Nền & bề mặt",
    tokens: [
      { name: "--background", use: "Nền trang" },
      { name: "--background-1", use: "Thẻ, khung, sidebar admin" },
      { name: "--background-2", use: "Nền lõm, vùng phụ" },
      { name: "--card", use: "Thẻ nổi (legal, popup)" },
      { name: "--surface", use: "Khối code, ô thông tin" },
      { name: "--surface-1", use: "Nền code inline" },
      { name: "--surface-2", use: "Thanh tiến độ rỗng" },
      { name: "--layer-hover", use: "Hover của dòng / mục điều hướng" },
      { name: "--navbar", use: "Thanh đầu trang" },
    ],
  },
  {
    title: "Chữ",
    tokens: [
      { name: "--foreground", use: "Chữ chính" },
      { name: "--muted-foreground", use: "Mô tả, nhãn phụ" },
      { name: "--muted-foreground-1", use: "Đoạn văn dài phụ" },
      { name: "--muted-foreground-2", use: "Chữ phụ đậm hơn" },
    ],
  },
  {
    title: "Viền & trạng thái",
    tokens: [
      { name: "--border", use: "Viền mặc định (đã đặt cho mọi phần tử)" },
      { name: "--border-line-3", use: "Viền đậm hơn" },
      { name: "--destructive", use: "Nút xoá, lỗi" },
      { name: "--destructive-hover", use: "Hover nút xoá" },
      { name: "--destructive-foreground", use: "Chữ trên nền destructive" },
      { name: "--success", use: "Thành công, đạt, đã thuộc" },
      { name: "--success-foreground", use: "Chữ trên nền success" },
      { name: "--warning", use: "Cảnh báo, tạm dừng, cần xem lại" },
      { name: "--warning-foreground", use: "Chữ trên nền warning" },
    ],
  },
];

const CONTRAST_PAIRS: { fg: string; bg: string; label: string }[] = [
  { fg: "--foreground", bg: "--background", label: "Chữ chính / nền trang" },
  { fg: "--foreground", bg: "--background-1", label: "Chữ chính / thẻ" },
  { fg: "--muted-foreground", bg: "--background", label: "Chữ phụ / nền trang" },
  { fg: "--muted-foreground", bg: "--background-1", label: "Chữ phụ / thẻ" },
  { fg: "--primary-foreground", bg: "--primary", label: "Chữ nút / nút chính" },
  { fg: "--primary", bg: "--background", label: "Link / nền trang" },
  { fg: "--destructive-foreground", bg: "--destructive", label: "Chữ / nút xoá" },
  { fg: "--destructive", bg: "--background-1", label: "Chữ lỗi / thẻ" },
  { fg: "--success-foreground", bg: "--success", label: "Chữ / nền thành công" },
  { fg: "--success", bg: "--background-1", label: "Chữ thành công / thẻ" },
  { fg: "--warning-foreground", bg: "--warning", label: "Chữ / nền cảnh báo" },
  { fg: "--warning", bg: "--background-1", label: "Chữ cảnh báo / thẻ" },
];

const TYPE_SCALE = [
  { cls: "text-2xl font-semibold tracking-tight", use: "Tiêu đề trang (h1)" },
  { cls: "text-lg font-semibold", use: "Tiêu đề khối (h2)" },
  { cls: "text-sm font-semibold uppercase tracking-wide text-[var(--muted-foreground)]", use: "Nhãn nhóm" },
  { cls: "text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--primary)]", use: "Eyebrow (dòng nhỏ trên tiêu đề)" },
  { cls: "text-sm", use: "Chữ thân mặc định trong admin" },
  { cls: "text-xs text-[var(--muted-foreground)]", use: "Mô tả, chú thích" },
  { cls: "text-3xl font-bold tabular-nums", use: "Số thống kê" },
  { cls: "font-mono text-xs", use: "Đường dẫn, mã" },
];

const RADII = [
  { cls: "rounded-md", use: "Nhãn cấp độ, nút nhỏ trong khối code" },
  { cls: "rounded-lg", use: "Nút chuẩn, ô nhập" },
  { cls: "rounded-xl", use: "Nút to cả hàng, mục điều hướng, khối code" },
  { cls: "rounded-2xl", use: "Thẻ / khung nội dung" },
  { cls: "rounded-full", use: "Chip, pill, tab, huy hiệu" },
];

const MOTION = [
  { cls: "animate-card-in", use: "Đổi mặt thẻ học (180 ms, nhấc nhẹ — không lật 3D)" },
  { cls: "stage-pop", use: "Khối hiện ra ở màn hoàn thành phiên" },
  { cls: "exam-seal", use: "Con dấu khi duyệt bản nháp đề" },
];

interface Resolved {
  raw: string;
  rgb: [number, number, number] | null;
}

const ALL_TOKENS = [
  ...new Set([
    ...SCALE,
    ...SEMANTIC.flatMap((g) => g.tokens.map((t) => t.name)),
    ...CONTRAST_PAIRS.flatMap((p) => [p.fg, p.bg]),
  ]),
];

/*
 * Token values as an external store: read from the DOM, re-read when
 * <html data-theme / data-accent> changes. Empty on the server.
 */
const EMPTY: Record<string, Resolved> = {};
let cache: Record<string, Resolved> | null = null;

function readTokens(): Record<string, Resolved> {
  const root = getComputedStyle(document.documentElement);
  const probe = document.createElement("span");
  probe.style.display = "none";
  document.body.appendChild(probe);
  const out: Record<string, Resolved> = {};
  for (const n of ALL_TOKENS) {
    probe.style.color = "";
    probe.style.color = `var(${n})`;
    out[n] = { raw: root.getPropertyValue(n).trim(), rgb: parseRgb(getComputedStyle(probe).color) };
  }
  probe.remove();
  return out;
}

function subscribeTokens(onChange: () => void) {
  const obs = new MutationObserver(() => {
    cache = null;
    onChange();
  });
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-accent"] });
  return () => obs.disconnect();
}

const tokenSnapshot = () => (cache ??= readTokens());
const serverTokenSnapshot = () => EMPTY;

function parseRgb(s: string): [number, number, number] | null {
  const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function luminance([r, g, b]: [number, number, number]) {
  const ch = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

function contrast(a: [number, number, number], b: [number, number, number]) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

function Section({ title, desc, children }: { title: string; desc?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-10 first:mt-6">
      <h2 className="text-lg font-semibold text-[var(--foreground)]">{title}</h2>
      {desc && <p className="mt-1 max-w-3xl text-sm text-[var(--muted-foreground)]">{desc}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Swatch({ name, value, use }: { name: string; value?: string; use?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--background-1)] p-2.5">
      <span aria-hidden="true" className="size-10 shrink-0 rounded-lg border border-[var(--border)]" style={{ background: `var(${name})` }} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <code className="truncate font-mono text-xs font-semibold text-[var(--foreground)]">{name}</code>
        </span>
        <span className="block truncate font-mono text-[11px] text-[var(--muted-foreground)]" title={value}>
          {value || "—"}
        </span>
        {use && <span className="block truncate text-xs text-[var(--muted-foreground)]" title={use}>{use}</span>}
      </span>
      <CopyButton text={`var(${name})`} label="Copy" className="shrink-0" />
    </div>
  );
}

export function Foundations() {
  const tokens = useSyncExternalStore(subscribeTokens, tokenSnapshot, serverTokenSnapshot);
  const [replay, setReplay] = useState(0);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4">
        <span className="text-sm font-medium text-[var(--foreground)]">Xem với:</span>
        <ThemeToggle />
        <AccentPicker />
        <span className="text-xs text-[var(--muted-foreground)]">
          Đổi ở đây là đổi cho cả trang (như người dùng thật); giá trị bên dưới cập nhật theo.
        </span>
      </div>

      <Section
        title="Thang màu thương hiệu"
        desc={
          <>
            Mọi màu thương hiệu suy ra từ <code className="font-mono text-xs">--primary-50…950</code>. Đổi bảng màu chỉ cần sửa thang này
            trong <code className="font-mono text-xs">app/themes/theme.css</code>; 6 màu nhấn ({ACCENTS.map((a) => a.label).join(", ")}) ghi đè đúng thang này.
          </>
        }
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {SCALE.map((n) => (
            <Swatch key={n} name={n} value={tokens[n]?.raw} />
          ))}
        </div>
      </Section>

      {SEMANTIC.map((g) => (
        <Section key={g.title} title={g.title}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {g.tokens.map((t) => (
              <Swatch key={t.name} name={t.name} value={tokens[t.name]?.raw} use={t.use} />
            ))}
          </div>
        </Section>
      ))}

      <Section title="Độ tương phản" desc="Tính trên màu đang hiển thị. Chữ thường cần ≥ 4.5:1 (WCAG AA); chữ ≥ 18px đậm cần ≥ 3:1.">
        <div className="overflow-x-auto rounded-2xl border border-[var(--border)]">
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="bg-[var(--background-1)] text-left text-xs uppercase tracking-wide text-[var(--muted-foreground)]">
              <tr>
                <th className="px-4 py-2 font-medium">Cặp màu</th>
                <th className="px-4 py-2 font-medium">Mẫu</th>
                <th className="px-4 py-2 text-right font-medium">Tỉ lệ</th>
                <th className="px-4 py-2 font-medium">AA</th>
              </tr>
            </thead>
            <tbody>
              {CONTRAST_PAIRS.map((p) => {
                const fg = tokens[p.fg]?.rgb;
                const bg = tokens[p.bg]?.rgb;
                const ratio = fg && bg ? contrast(fg, bg) : null;
                const pass = ratio !== null && ratio >= 4.5;
                return (
                  <tr key={p.label} className="border-t border-[var(--border)]">
                    <td className="px-4 py-2">
                      <span className="block text-[var(--foreground)]">{p.label}</span>
                      <code className="font-mono text-[11px] text-[var(--muted-foreground)]">
                        {p.fg} / {p.bg}
                      </code>
                    </td>
                    <td className="px-4 py-2">
                      <span className="inline-block rounded-md px-2 py-1 text-sm font-medium" style={{ color: `var(${p.fg})`, background: `var(${p.bg})` }}>
                        Aa 日本語
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right font-mono tabular-nums">{ratio ? `${ratio.toFixed(2)}:1` : "—"}</td>
                    <td className="px-4 py-2">
                      {ratio === null ? (
                        <span className="text-[var(--muted-foreground)]">—</span>
                      ) : (
                        <span
                          className={
                            "rounded-full px-2 py-0.5 text-xs font-semibold " +
                            (pass
                              ? "bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary)]"
                              : "bg-[color-mix(in_srgb,var(--destructive)_14%,transparent)] text-[var(--destructive)]")
                          }
                        >
                          {pass ? "Đạt" : "Chưa đạt"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Chữ" desc="Font Geist (sans + mono) nạp bằng next/font trong app/layout.tsx. Chữ tiếng Nhật trên đề thi dùng lớp `exam-ja` (Mincho).">
        <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--background-1)]">
          {TYPE_SCALE.map((t) => (
            <li key={t.cls} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <span className={t.cls}>{t.use} · 日本語</span>
              <span className="flex items-center gap-2">
                <code className="font-mono text-[11px] text-[var(--muted-foreground)]">{t.cls}</code>
                <CopyButton text={t.cls} label="Copy" />
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Bo góc" desc="Chuẩn theo mẫu đang dùng nhiều nhất trong code (đếm ở trang Đồng bộ style).">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {RADII.map((r) => (
            <div key={r.cls} className="flex flex-col items-start gap-2">
              <span aria-hidden="true" className={`h-14 w-full border-2 border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] ${r.cls}`} />
              <code className="font-mono text-xs font-semibold text-[var(--foreground)]">{r.cls}</code>
              <span className="text-xs text-[var(--muted-foreground)]">{r.use}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Khung trang & khoảng cách">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[
            { cls: "mx-auto w-full max-w-6xl px-4 py-8 sm:px-6", use: "Khung mọi trang admin" },
            { cls: "rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-5", use: "Thẻ nội dung chuẩn" },
            { cls: "bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary)]", use: "Tô nhạt cho mục đang chọn / chip" },
            { cls: "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]", use: "Viền focus bàn phím" },
          ].map((x) => (
            <div key={x.cls} className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4">
              <p className="text-sm font-medium text-[var(--foreground)]">{x.use}</p>
              <div className="mt-2 flex items-start gap-2">
                <code className="min-w-0 flex-1 break-words font-mono text-[11px] text-[var(--muted-foreground)]">{x.cls}</code>
                <CopyButton text={x.cls} label="Copy" />
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Chuyển động"
        desc="Khai báo trong app/globals.css; mọi hiệu ứng đều tắt khi người dùng bật “giảm chuyển động” (prefers-reduced-motion)."
      >
        <div className="mb-3">
          <button
            type="button"
            onClick={() => setReplay((n) => n + 1)}
            className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)]"
          >
            Phát lại
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {MOTION.map((m) => (
            <div key={m.cls} className="rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4">
              <div className="flex h-20 items-center justify-center">
                <span
                  key={replay}
                  className={`${m.cls} inline-flex size-14 items-center justify-center rounded-xl bg-[var(--primary)] text-xl font-bold text-[var(--primary-foreground)]`}
                >
                  学
                </span>
              </div>
              <code className="font-mono text-xs font-semibold text-[var(--foreground)]">.{m.cls}</code>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">{m.use}</p>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}
