import type { Metadata } from "next";
import { KaiwaLobby } from "@/components/kaiwa/KaiwaLobby";

export const metadata: Metadata = {
  title: "AI Kaiwa — Luyện hội thoại",
  description: "Luyện hội thoại tiếng Nhật 1-1 với AI Sensei qua Video Call và Chat.",
};

export default function KaiwaLobbyPage() {
  return <KaiwaLobby />;
}
