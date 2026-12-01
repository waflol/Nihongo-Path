import type { Metadata } from "next";
import { CommunityPlaylistsConsole } from "@/components/admin/community-playlists-console";

export const metadata: Metadata = {
  title: "Playlist cộng đồng",
  description: "Quản lý playlist video shadowing hiện ở trang Cộng đồng.",
  robots: { index: false, follow: false },
};

export default function AdminCommunityPage() {
  return <CommunityPlaylistsConsole />;
}
