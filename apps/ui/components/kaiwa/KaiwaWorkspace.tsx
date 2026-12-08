"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  completeSession,
  formatDuration,
  getQuotaStatus,
  getSession,
  sendUserTurn,
} from "@/lib/kaiwa/client";
import { speakJapanese, stopSpeaking } from "@/lib/kaiwa/speech";
import type { KaiwaMode, KaiwaSession, QuotaStatus } from "@/lib/kaiwa/types";
import { KaiwaCallControls } from "./KaiwaCallControls";
import { KaiwaChatPanel } from "./KaiwaChatPanel";
import { KaiwaErrorBanner } from "./KaiwaErrorBanner";
import { KaiwaFeedbackPanel } from "./KaiwaFeedbackPanel";
import { KaiwaQuotaBadge } from "./KaiwaQuotaBadge";
import { KaiwaVideoStage } from "./KaiwaVideoStage";

interface KaiwaWorkspaceProps {
  sessionId: string;
  initialMode: KaiwaMode;
}

export function KaiwaWorkspace({ sessionId, initialMode }: KaiwaWorkspaceProps) {
  const router = useRouter();
  const [session, setSession] = useState<KaiwaSession | null>(null);
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [mode, setMode] = useState<KaiwaMode>(initialMode);
  const [hideScript, setHideScript] = useState(false);
  const [showFurigana, setShowFurigana] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [showDrawer, setShowDrawer] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([getSession(sessionId, initialMode), getQuotaStatus()])
      .then(([s, q]) => {
        if (!active) return;
        setSession(s);
        setQuota(q);
      })
      .catch(() => {
        if (active) setError("Không thể tải phiên hội thoại.");
      });
    return () => {
      active = false;
    };
  }, [sessionId, initialMode]);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSend = async (textJa: string) => {
    if (!session) return;
    setIsThinking(true);
    setError(null);
    try {
      const { userTurn, aiTurn } = await sendUserTurn(session.id, textJa);
      setSession((prev) =>
        prev ? { ...prev, turns: [...prev.turns, userTurn, aiTurn] } : prev,
      );
      if (mode === "video" && autoSpeak) {
        speakJapanese(aiTurn.ja, {
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    } catch {
      setError("Kết nối AI tạm thời gián đoạn. Phiên của bạn vẫn được giữ nguyên.");
    } finally {
      setIsThinking(false);
    }
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        {error ? (
          <KaiwaErrorBanner message={error} onRetry={() => router.refresh()} />
        ) : (
          <div className="h-96 animate-pulse rounded-2xl bg-gray-100" />
        )}
      </div>
    );
  }

  const lastAiTurn = [...session.turns].reverse().find((t) => t.role === "ai");

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <Link
            href="/learn/kaiwa"
            className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            ← Lobby
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-gray-900">
                {session.scenario.titleVi}
              </h1>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                {session.scenario.level}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              ● {formatDuration(elapsedSec)} · {session.turns.length} lượt
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quota && <KaiwaQuotaBadge quota={quota} variant="compact" />}

          <div className="flex rounded-lg border border-gray-200 bg-gray-100 p-0.5">
            <button
              type="button"
              onClick={() => setMode("video")}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                mode === "video" ? "bg-indigo-600 text-white" : "text-gray-600"
              }`}
            >
              Video Call
            </button>
            <button
              type="button"
              onClick={() => setMode("chat")}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                mode === "chat" ? "bg-indigo-600 text-white" : "text-gray-600"
              }`}
            >
              Chat
            </button>
          </div>

          {mode === "video" && !hideScript && (
            <button
              type="button"
              onClick={() => setShowDrawer((v) => !v)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              {showDrawer ? "Ẩn góp ý" : "Transcript & Góp ý"}
            </button>
          )}
        </div>
      </header>

      {error && (
        <KaiwaErrorBanner message={error} onDismiss={() => setError(null)} />
      )}

      {mode === "video" ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div
            className={`space-y-4 ${
              showDrawer && !hideScript ? "lg:col-span-8" : "lg:col-span-12"
            }`}
          >
            <KaiwaVideoStage
              scenario={session.scenario}
              lastAiTurn={lastAiTurn}
              isThinking={isThinking}
              isSpeaking={isSpeaking}
              autoSpeak={autoSpeak}
              hideScript={hideScript}
              showFurigana={showFurigana}
              cameraOn={cameraOn}
              onToggleAutoSpeak={() => {
                if (autoSpeak) stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
              onReplayVoice={() => {
                if (!lastAiTurn) return;
                speakJapanese(lastAiTurn.ja, {
                  onStart: () => setIsSpeaking(true),
                  onEnd: () => setIsSpeaking(false),
                });
              }}
            />
            <KaiwaCallControls
              hideScript={hideScript}
              showFurigana={showFurigana}
              cameraOn={cameraOn}
              hintChips={session.hintChips}
              isThinking={isThinking}
              onToggleHideScript={() => setHideScript((v) => !v)}
              onToggleFurigana={() => setShowFurigana((v) => !v)}
              onToggleCamera={() => setCameraOn((v) => !v)}
              onSendSpeech={handleSend}
              onEndCall={async () => {
                await completeSession(session.id);
                router.push(`/learn/kaiwa/${session.id}/summary`);
              }}
            />
          </div>

          {showDrawer && !hideScript && (
            <div className="lg:col-span-4">
              <KaiwaFeedbackPanel turns={session.turns} />
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <KaiwaChatPanel
              turns={session.turns}
              hideScript={hideScript}
              showFurigana={showFurigana}
              isThinking={isThinking}
              onSendMessage={handleSend}
            />
          </div>
          <div className="lg:col-span-4">
            <KaiwaFeedbackPanel turns={session.turns} />
          </div>
        </div>
      )}
    </div>
  );
}
