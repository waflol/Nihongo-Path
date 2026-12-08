"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addMemory,
  createSession,
  formatDuration,
  getQuotaStatus,
  listMemories,
  listRecentSessions,
  listScenarios,
  removeMemory,
} from "@/lib/kaiwa/client";
import type {
  JlptLevel,
  KaiwaMode,
  KaiwaScenario,
  KaiwaSessionSummary,
  QuotaStatus,
  ScenarioCategory,
  UserKaiwaMemory,
} from "@/lib/kaiwa/types";
import { KaiwaErrorBanner } from "./KaiwaErrorBanner";
import { KaiwaMemoryModal } from "./KaiwaMemoryModal";
import { KaiwaQuotaBadge } from "./KaiwaQuotaBadge";

const JLPT_FILTERS: Array<"ALL" | JlptLevel> = ["ALL", "N5", "N4", "N3", "N2", "N1"];

const CATEGORY_TABS: Array<{ key: "ALL" | ScenarioCategory; label: string }> = [
  { key: "ALL", label: "Tất cả" },
  { key: "daily", label: "Đời sống" },
  { key: "work", label: "Công việc" },
  { key: "travel", label: "Du lịch" },
  { key: "free", label: "Tự do" },
];

export function KaiwaLobby() {
  const router = useRouter();
  const [scenarios, setScenarios] = useState<KaiwaScenario[]>([]);
  const [recent, setRecent] = useState<KaiwaSessionSummary[]>([]);
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [memories, setMemories] = useState<UserKaiwaMemory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [levelFilter, setLevelFilter] = useState<"ALL" | JlptLevel>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | ScenarioCategory>("ALL");
  const [memoryOpen, setMemoryOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sc, rec, q, mem] = await Promise.all([
        listScenarios(),
        listRecentSessions(),
        getQuotaStatus(),
        listMemories(),
      ]);
      setScenarios(sc);
      setRecent(rec);
      setQuota(q);
      setMemories(mem);
    } catch {
      setError("Không thể tải dữ liệu AI Kaiwa. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void Promise.all([
      listScenarios(),
      listRecentSessions(),
      getQuotaStatus(),
      listMemories(),
    ])
      .then(([sc, rec, q, mem]) => {
        if (!active) return;
        setScenarios(sc);
        setRecent(rec);
        setQuota(q);
        setMemories(mem);
      })
      .catch(() => {
        if (active) setError("Không thể tải dữ liệu AI Kaiwa. Vui lòng thử lại.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isQuotaExceeded = quota ? quota.limitMinutes - quota.usedMinutes <= 0 : false;

  const filteredScenarios = useMemo(() => {
    return scenarios.filter((s) => {
      if (s.isDailyCompanion) return false;
      if (levelFilter !== "ALL" && s.level !== levelFilter) return false;
      if (categoryFilter !== "ALL" && s.category !== categoryFilter) return false;
      return true;
    });
  }, [scenarios, levelFilter, categoryFilter]);

  const startSession = async (scenarioId: string, mode: KaiwaMode) => {
    if (isQuotaExceeded) return;
    const created = await createSession(scenarioId, mode);
    router.push(`/learn/kaiwa/${created.id}?mode=${mode}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header + Quota */}
      <div className="grid gap-4 lg:grid-cols-3 lg:items-center">
        <div className="lg:col-span-2">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            AI Kaiwa — Luyện hội thoại tiếng Nhật
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Gọi video 1-1 tự nhiên như người bản xứ, hỗ trợ Ẩn script để luyện nghe và chấm điểm sau phiên.
          </p>
        </div>
        {quota && <KaiwaQuotaBadge quota={quota} variant="card" />}
      </div>

      {error && <KaiwaErrorBanner message={error} onRetry={loadData} />}

      {/* Daily Companion Featured Card */}
      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-indigo-50/50 p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-700">
              <span>● Daily Companion</span>
              <span>Theo thói quen hằng ngày</span>
            </div>
            <h2 className="text-lg font-bold text-gray-900">
              Gọi tự do hằng ngày với Aoi Sensei
            </h2>
            <p className="max-w-2xl text-sm text-gray-600">
              Sensei ghi nhớ {memories.length} thói quen &amp; mục tiêu của bạn, tự điều chỉnh lời chào theo khung giờ để trò chuyện tự nhiên như bạn thân.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMemoryOpen(true)}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Ký ức của Sensei ({memories.length})
            </button>
            <button
              type="button"
              disabled={isQuotaExceeded}
              onClick={() => startSession("daily-companion", "video")}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Gọi Video ngay
            </button>
          </div>
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {JLPT_FILTERS.map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setLevelFilter(lv)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                levelFilter === lv
                  ? "bg-indigo-600 text-white"
                  : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {lv === "ALL" ? "Tất cả JLPT" : lv}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-gray-200 bg-gray-100 p-1">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategoryFilter(tab.key)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                categoryFilter === tab.key
                  ? "bg-white text-gray-900 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scenario Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-xl border border-gray-200 bg-gray-100" />
          ))}
        </div>
      ) : filteredScenarios.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-gray-700">
            Không có kịch bản nào khớp với bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => {
              setLevelFilter("ALL");
              setCategoryFilter("ALL");
            }}
            className="mt-3 text-xs font-semibold text-indigo-600 hover:underline"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredScenarios.map((sc) => (
            <div
              key={sc.id}
              className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {sc.level}
                    </span>
                  </div>
                  <span className="text-xs text-gray-500">~{sc.estimatedMinutes} phút</span>
                </div>
                <p className="mt-2.5 text-xs font-medium text-gray-500">{sc.titleJa}</p>
                <h3 className="text-base font-bold text-gray-900">{sc.titleVi}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-gray-600">{sc.description}</p>
              </div>

              <div className="mt-4 flex items-center gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isQuotaExceeded}
                  onClick={() => startSession(sc.id, "video")}
                  className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Video Call
                </button>
                <button
                  type="button"
                  disabled={isQuotaExceeded}
                  onClick={() => startSession(sc.id, "chat")}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Chat
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recent Sessions */}
      <section className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-bold text-gray-900">Phiên gần đây</h2>
        {recent.length === 0 ? (
          <p className="mt-3 text-xs text-gray-500">Bạn chưa có phiên hội thoại nào.</p>
        ) : (
          <div className="mt-3 divide-y divide-gray-100">
            {recent.map((item) => (
              <div
                key={item.sessionId}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-gray-900">
                      {item.scenario?.titleVi ?? "Phiên hội thoại"}
                    </span>
                    <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                      {item.scenario?.level ?? "N4"}
                    </span>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {item.scores?.overall ?? 7.5}/9.0
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {item.completedAt} · {formatDuration(item.durationSec)} · {item.turnCount} lượt nói
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/learn/kaiwa/${item.sessionId}/summary`}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Xem tổng kết
                  </Link>
                  <Link
                    href={`/learn/kaiwa/${item.sessionId}?mode=${item.mode}`}
                    className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    Tiếp tục
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <KaiwaMemoryModal
        open={memoryOpen}
        memories={memories}
        onClose={() => setMemoryOpen(false)}
        onAdd={async (fact, cat) => {
          const added = await addMemory(fact, cat);
          setMemories((prev) => [added, ...prev]);
        }}
        onRemove={async (id) => {
          await removeMemory(id);
          setMemories((prev) => prev.filter((m) => m.id !== id));
        }}
      />
    </div>
  );
}
