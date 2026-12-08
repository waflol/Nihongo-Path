import { KaiwaWorkspace } from "@/components/kaiwa/KaiwaWorkspace";
import type { KaiwaMode } from "@/lib/kaiwa/types";

interface KaiwaSessionPageProps {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ mode?: string }>;
}

export default async function KaiwaSessionPage({
  params,
  searchParams,
}: KaiwaSessionPageProps) {
  const { sessionId } = await params;
  const { mode } = await searchParams;
  const initialMode: KaiwaMode = mode === "chat" ? "chat" : "video";

  return <KaiwaWorkspace sessionId={sessionId} initialMode={initialMode} />;
}
