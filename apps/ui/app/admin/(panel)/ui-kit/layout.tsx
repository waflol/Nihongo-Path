import type { ReactNode } from "react";
import { KitNav } from "@/components/admin/ui-kit/kit-nav";

/**
 * UI docs (/admin/ui-kit, NP-117…120): shared frame + tabs. Read-only, no API
 * call; the role gate is the panel layout's.
 */
export default function UiKitLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Tài liệu giao diện</p>
      <KitNav />
      <div className="mt-6">{children}</div>
    </div>
  );
}
