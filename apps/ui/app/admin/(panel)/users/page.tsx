import type { Metadata } from "next";
import { Suspense } from "react";
import { UsersConsole } from "@/components/admin/users-console";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Quản lý người dùng",
  description: "Danh sách tài khoản, trạng thái hoạt động và phân quyền.",
  robots: { index: false, follow: false },
};

/** Admin user management. The role gate lives in the panel layout. */
export default function AdminUsersPage() {
  return (
    <Suspense fallback={<p className="py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <Console />
    </Suspense>
  );
}

// The layout's boundary is already revealed when navigating between admin pages,
// so the page needs its own for the session read to not hold the navigation.
async function Console() {
  const session = await getSession();
  return <UsersConsole meId={session.user?.id ?? ""} meRole={session.user?.role ?? "ADMIN"} />;
}
