"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";

interface NavItem {
  href: string;
  label: string;
  desc: string;
  icon: ReactNode;
}

const iconProps = {
  "aria-hidden": true,
  className: "size-5 shrink-0",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const NAV: NavItem[] = [
  {
    href: "/admin",
    label: "Tổng quan",
    desc: "Lối tắt tới các mục quản trị",
    icon: (
      <svg {...iconProps}>
        <path d="M3 12 12 4l9 8M5 10v10h5v-6h4v6h5V10" />
      </svg>
    ),
  },
  {
    href: "/admin/decks",
    label: "Bộ thẻ chung",
    desc: "Tạo, sửa, xoá bộ thẻ dùng chung",
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="6" width="14" height="14" rx="2" />
        <path d="M7 6V4h14v14h-2" />
      </svg>
    ),
  },
  {
    href: "/admin/feedback",
    label: "Hộp thư phản hồi",
    desc: "Góp ý chung: từ vựng, transcript, bản dịch + lịch sử xử lý",
    icon: (
      <svg {...iconProps}>
        <path d="M4 4h16v12H7l-3 4zM8 8h8M8 11h5" />
      </svg>
    ),
  },
  {
    href: "/admin/entitlements",
    label: "Hạn mức & gói",
    desc: "Giới hạn tính năng theo gói (MIỄN PHÍ/PRO/VIP), chu kỳ & chính sách vượt",
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="8" width="18" height="12" rx="2" />
        <path d="M7 8V6a5 5 0 0 1 10 0v2M12 12v3" />
      </svg>
    ),
  },
  {
    href: "/admin/exams",
    label: "Đề thi",
    desc: "Đề thi từ file PDF và đề soạn tay",
    icon: (
      <svg {...iconProps}>
        <path d="M9 5h6a1 1 0 0 1 1 1v2h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h1V6a1 1 0 0 1 1-1zM9 5v2h6V5M12 12v4m0 0-2-2m2 2 2-2" />
      </svg>
    ),
  },
  {
    href: "/admin/import",
    label: "Nhập thẻ từ file",
    desc: "CSV / XLSX → xem trước → xác nhận",
    icon: (
      <svg {...iconProps}>
        <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </svg>
    ),
  },
  {
    href: "/admin/ai",
    label: "Dịch vụ AI",
    desc: "Thêm khoá, ưu tiên, xếp hạng",
    icon: (
      <svg {...iconProps}>
        <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z" />
      </svg>
    ),
  },
  {
    href: "/admin/ai-activity",
    label: "Theo dõi AI",
    desc: "Hoạt động trực tiếp + lịch sử gọi AI",
    icon: (
      <svg {...iconProps}>
        <path d="M3 12h4l3-8 4 16 3-8h4" />
      </svg>
    ),
  },
  {
    href: "/admin/ai-eval",
    label: "Đánh giá AI",
    desc: "Benchmark dịch vụ AI theo JLPT",
    icon: (
      <svg {...iconProps}>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    ),
  },
  {
    href: "/admin/ai-playground",
    label: "Sân chơi AI",
    desc: "Tạo câu, dịch, phân tích ngữ pháp",
    icon: (
      <svg {...iconProps}>
        <path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5" />
      </svg>
    ),
  },
  {
    href: "/admin/reading-overrides",
    label: "Từ vựng đã học",
    desc: "Từ được sửa tay hoặc Bỏ qua — AI kiểm tra sẽ bỏ qua",
    icon: (
      <svg {...iconProps}>
        <path d="M4 6h10M4 12h7M4 18h10M17 8l3 3-6 6h-3v-3z" />
      </svg>
    ),
  },
  {
    href: "/admin/content",
    label: "Nội dung học",
    desc: "Giáo trình, từ vựng, ngữ pháp",
    icon: (
      <svg {...iconProps}>
        <path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h6M8 11h6" />
      </svg>
    ),
  },
  {
    href: "/admin/kanji",
    label: "Kanji N5–N1",
    desc: "Quản lý chữ Hán, âm Hán Việt, liên tưởng",
    icon: (
      <svg {...iconProps}>
        <path d="M4 6h16M12 6v14M7 11h10M6 16h12" />
      </svg>
    ),
  },
  {
    href: "/admin/shadowing",
    label: "Bài shadowing",
    desc: "Bài học và playlist cộng đồng",
    icon: (
      <svg {...iconProps}>
        <path d="M12 4v16M8 8v8M4 10v4M16 7v10M20 10v4" />
      </svg>
    ),
  },
  {
    href: "/admin/users",
    label: "Người dùng",
    desc: "Tài khoản, trạng thái, phân quyền",
    icon: (
      <svg {...iconProps}>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />
      </svg>
    ),
  },
  {
    href: "/admin/redis",
    label: "Redis",
    desc: "Key, tác vụ đang chạy, xoá dữ liệu",
    icon: (
      <svg {...iconProps}>
        <path d="M12 3 3 7.5 12 12l9-4.5L12 3Z" />
        <path d="M3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5" />
      </svg>
    ),
  },
  {
    href: "/admin/system",
    label: "Máy chủ",
    desc: "Theo dõi RAM, ổ đĩa, CPU",
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="4" width="18" height="6" rx="1.5" />
        <rect x="3" y="14" width="18" height="6" rx="1.5" />
        <path d="M7 7h.01M7 17h.01" />
      </svg>
    ),
  },
  {
    href: "/admin/logs",
    label: "Nhật ký hệ thống",
    desc: "Theo dõi request tới backend",
    icon: (
      <svg {...iconProps}>
        <path d="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5" />
      </svg>
    ),
  },
  {
    href: "/admin/ui-kit",
    label: "Tài liệu giao diện",
    desc: "Component, cách dùng, set up, đồng bộ style",
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <path d="M14 17.5h7M17.5 14v7" />
      </svg>
    ),
  },
];

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

/* Collapsed state of the desktop sidebar, remembered per browser. */
const COLLAPSED_KEY = "admin-sidebar-collapsed";
const listeners = new Set<() => void>();
let collapsedMemory: boolean | null = null;

function readCollapsed() {
  if (collapsedMemory === null) {
    try {
      collapsedMemory = localStorage.getItem(COLLAPSED_KEY) === "1";
    } catch {
      collapsedMemory = false;
    }
  }
  return collapsedMemory;
}

function writeCollapsed(next: boolean) {
  collapsedMemory = next;
  try {
    localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
  } catch {
    /* storage unavailable: keep it for this visit only */
  }
  listeners.forEach((notify) => notify());
}

function subscribeCollapsed(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/**
 * Admin chrome: a sticky sidebar on desktop (collapsible to an icon rail), a
 * horizontally scrollable pill bar on small screens, and the page content
 * beside/below it.
 */
export function AdminShell({
  children,
  userLabel,
  role,
}: {
  children: ReactNode;
  userLabel: string;
  role: string;
}) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const toggleLabel = collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên";

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-0 px-0 md:flex-row md:px-4 lg:px-6">
      {/* Desktop sidebar */}
      <aside className={`hidden shrink-0 transition-[width] duration-200 md:block ${collapsed ? "w-[4.5rem]" : "w-64"}`}>
        <div className={`sticky top-16 flex h-[calc(100vh-4rem)] flex-col py-4 ${collapsed ? "pr-2" : "pr-4"}`}>
          <button
            type="button"
            onClick={() => writeCollapsed(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={toggleLabel}
            title={toggleLabel}
            className={`mb-2 flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)] ${
              collapsed ? "justify-center" : "self-end"
            }`}
          >
            {!collapsed && <span>Thu gọn</span>}
            <svg {...iconProps}>
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d={collapsed ? "M9 4v16M14 9l3 3-3 3" : "M9 4v16M17 9l-3 3 3 3"} />
            </svg>
          </button>

          <div
            className={`mb-3 shrink-0 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4 ${collapsed ? "hidden" : ""}`}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">
              Khu quản trị
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-[var(--foreground)]" title={userLabel}>
              {userLabel}
            </p>
            <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
              {role === "SUPER_ADMIN" ? "Super admin" : "Admin"}
            </p>
          </div>

          <nav aria-label="Điều hướng quản trị" className="-mr-2 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-2">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : item.desc}
                  aria-label={collapsed ? item.label : undefined}
                  className={
                    (collapsed ? "justify-center py-2.5 " : "py-2 ") +
                    "group flex shrink-0 items-center gap-3 rounded-xl px-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-focus)] " +
                    (active
                      ? "bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary)]"
                      : "text-[var(--foreground)] hover:bg-[var(--layer-hover)]")
                  }
                >
                  <span className={active ? "text-[var(--primary)]" : "text-[var(--muted-foreground)] group-hover:text-[var(--foreground)]"}>
                    {item.icon}
                  </span>
                  <span className={collapsed ? "hidden" : "min-w-0"}>
                    <span className="block text-sm font-semibold leading-5">{item.label}</span>
                    <span className="block truncate text-xs leading-4 text-[var(--muted-foreground)] [@media(max-height:800px)]:hidden">
                      {item.desc}
                    </span>
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-2 shrink-0 border-t border-[var(--border)] pt-2">
            <Link
              href="/learn"
              title={collapsed ? "Về khu học tập" : undefined}
              aria-label={collapsed ? "Về khu học tập" : undefined}
              className={`${collapsed ? "justify-center " : ""}flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]`}
            >
              <span aria-hidden="true">←</span>
              {!collapsed && "Về khu học tập"}
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <nav
        aria-label="Điều hướng quản trị"
        className="sticky top-16 z-30 flex gap-2 overflow-x-auto border-b border-[var(--border)] bg-[var(--navbar)] px-4 py-2 md:hidden"
      >
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium " +
                (active
                  ? "border-[color-mix(in_srgb,var(--primary)_45%,transparent)] bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-[var(--primary)]"
                  : "border-[var(--border)] text-[var(--muted-foreground)]")
              }
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="min-w-0 max-w-full flex-1 overflow-x-clip md:border-l md:border-[var(--border)]">{children}</div>
    </div>
  );
}
