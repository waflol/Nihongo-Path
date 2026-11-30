import type { Metadata } from "next";
import { ShadowingAdminConsole } from "@/components/admin/shadowing-console";

export const metadata: Metadata = {
  title: "Bài shadowing",
  description: "Soạn bài shadowing: âm thanh, câu có mốc thời gian, nhập phụ đề SRT/VTT.",
  robots: { index: false, follow: false },
};

export default function AdminShadowingPage() {
  return <ShadowingAdminConsole />;
}
