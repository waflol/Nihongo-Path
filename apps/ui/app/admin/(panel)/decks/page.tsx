import type { Metadata } from "next";
import { SharedCourses } from "@/components/admin/shared-courses";
import { SharedDecksConsole } from "@/components/admin/shared-decks-console";

export const metadata: Metadata = {
  title: "Bộ Thẻ Từ Vựng",
  description: "Tạo, chỉnh và xem bộ thẻ từ vựng dùng chung cho người học.",
  robots: { index: false, follow: false },
};

/** Admin shared-deck management (P3-UI-04). The role gate lives in the panel layout. */
export default function AdminDecksPage() {
  return (
    <>
      <SharedCourses />
      <SharedDecksConsole />
    </>
  );
}
