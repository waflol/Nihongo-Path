import Link from "next/link";
import { formatDuration, getSessionSummary } from "@/lib/kaiwa/client";
import { KaiwaReplayTranscript } from "@/components/kaiwa/KaiwaReplayTranscript";
import { KaiwaSummaryReport } from "@/components/kaiwa/KaiwaSummaryReport";

interface KaiwaSummaryPageProps {
  params: Promise<{ sessionId: string }>;
}

export default async function KaiwaSummaryPage({ params }: KaiwaSummaryPageProps) {
  const { sessionId } = await params;
  const summary = await getSessionSummary(sessionId);

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-gray-900">
              Tổng kết phiên Kaiwa · {summary.scenario.titleVi}
            </h1>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              JLPT {summary.scenario.level}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-gray-500">
            Thời lượng {formatDuration(summary.durationSec)} · {summary.turnCount} lượt nói · {summary.completedAt}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/learn/kaiwa"
            className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            Về Lobby
          </Link>
          <Link
            href={`/learn/kaiwa/${summary.scenario.id}-retry?mode=${summary.mode}`}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Luyện lại kịch bản
          </Link>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <KaiwaSummaryReport scores={summary.scores} turns={summary.turns} />
        <KaiwaReplayTranscript durationSec={summary.durationSec} turns={summary.turns} />
      </div>
    </div>
  );
}
