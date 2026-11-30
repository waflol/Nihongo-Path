"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const KIT_SECTIONS = [
  { href: "/admin/ui-kit", label: "Tổng quan" },
  { href: "/admin/ui-kit/setup", label: "Set up" },
  { href: "/admin/ui-kit/tokens", label: "Nền tảng" },
  { href: "/admin/ui-kit/components", label: "Component" },
  { href: "/admin/ui-kit/sync", label: "Đồng bộ style" },
] as const;

/** Tabs between the UI-docs pages (same pill style as the admin mobile bar). */
export function KitNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Mục tài liệu giao diện" className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {KIT_SECTIONS.map((s) => {
        const active = pathname === s.href;
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={active ? "page" : undefined}
            className={
              "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)] " +
              (active
                ? "border-[color-mix(in_srgb,var(--primary)_45%,transparent)] bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary)]"
                : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]")
            }
          >
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}
