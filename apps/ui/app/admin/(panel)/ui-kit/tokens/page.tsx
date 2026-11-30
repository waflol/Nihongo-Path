import type { Metadata } from "next";
import { Foundations } from "@/components/admin/ui-kit/foundations";

export const metadata: Metadata = {
  title: "Nền tảng — Tài liệu giao diện",
  robots: { index: false, follow: false },
};

/** Design tokens read live from theme.css (NP-117). */
export default function UiKitTokensPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Nền tảng</h1>
      <p className="mt-1 max-w-3xl text-sm text-[var(--muted-foreground)]">
        Màu, chữ, bo góc, khoảng cách và chuyển động. Giá trị màu đọc trực tiếp từ trình duyệt nên luôn khớp{" "}
        <code className="font-mono text-xs">app/themes/theme.css</code>.
      </p>
      <Foundations />
    </div>
  );
}
