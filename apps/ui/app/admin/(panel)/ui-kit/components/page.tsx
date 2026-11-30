import type { Metadata } from "next";
import { AUDIT } from "@/components/admin/ui-kit/audit";
import { ComponentCatalog } from "@/components/admin/ui-kit/component-catalog";
import { KIT_ENTRIES } from "@/components/admin/ui-kit/registry";

export const metadata: Metadata = {
  title: "Component — Tài liệu giao diện",
  robots: { index: false, follow: false },
};

/** Documented components: live demo, props, usage, where they are used (NP-118). */
export default function UiKitComponentsPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Component</h1>
      <p className="mt-1 max-w-3xl text-sm text-[var(--muted-foreground)]">
        Component đang dùng trên site: xem trực tiếp (với dữ liệu mẫu), props, đoạn code mẫu và số file đang dùng. Component tự gọi API
        hoặc cần đăng nhập chỉ có mô tả và chỗ xem thật. Còn {AUDIT.coverage.undocumented.length} component chưa có tài liệu — xem cuối trang
        Đồng bộ style.
      </p>
      <div className="mt-6">
        <ComponentCatalog entries={KIT_ENTRIES} audit={AUDIT.components} />
      </div>
    </div>
  );
}
