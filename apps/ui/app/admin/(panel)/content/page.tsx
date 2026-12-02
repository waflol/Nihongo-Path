import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminContentConsole, type ContentKind } from "@/components/admin/content-console";

export const metadata: Metadata = {
  title: "Nội dung học",
  description: "Quản trị giáo trình, chủ đề, bối cảnh và ngữ pháp.",
  robots: { index: false, follow: false },
};

const KINDS: ContentKind[] = ["textbooks", "categories", "groups", "decks"];

/** Admin content console (P2-UI-04). The role gate lives in the panel layout. */
export default function AdminContentPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  return (
    <Suspense fallback={<p className="py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <AsyncAdminContentPage searchParams={searchParams} />
    </Suspense>
  );
}

// Awaiting URL data inside Suspense keeps navigation instant (Next.js "URL data outside of Suspense").
async function AsyncAdminContentPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const initialKind = KINDS.find((k) => k === tab);
  return <AdminContentConsole initialKind={initialKind} />;
}
