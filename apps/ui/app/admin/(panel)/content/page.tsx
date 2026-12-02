import type { Metadata } from "next";
import { AdminContentConsole, type ContentKind } from "@/components/admin/content-console";

export const metadata: Metadata = {
  title: "Quản trị nội dung",
  description: "CRUD nội dung học (giáo trình, đơn vị, từ vựng, ngữ pháp).",
  robots: { index: false, follow: false },
};

const KINDS: ContentKind[] = ["textbooks", "units", "vocabulary", "grammar"];

/** Admin content console (P2-UI-04). The role gate lives in the panel layout. */
export default async function AdminContentPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const initialKind = KINDS.find((k) => k === tab);
  return <AdminContentConsole initialKind={initialKind} />;
}
