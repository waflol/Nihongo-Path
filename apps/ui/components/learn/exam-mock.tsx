"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LevelBadge } from "@/components/learn/level-select";
import type { AttemptListItem, ExamListItem, ExamStats, MixAvailability } from "./exam-types";
import { AttemptList, btnPrimary, card, empty, getJson, Pills, startSitting } from "./exam-hub-parts";

/**
 * Timed mock exams of one level (NP-414): the published papers in their printed
 * order, a mock mixed from them (NP-412), my sittings and my progress.
 */

type Tab = "fixed" | "mix" | "done" | "stats";

const TABS = [
  { key: "fixed", label: "Đề cố định" },
  { key: "mix", label: "Đề xáo trộn" },
  { key: "done", label: "Đã làm" },
  { key: "stats", label: "Thống kê" },
] as const;

const KIND_FILTERS = [
  { key: "", label: "Tất cả" },
  { key: "full", label: "Đề đầy đủ" },
  { key: "section", label: "Theo phần" },
] as const;

export function ExamMock({ level, onError }: { level: string; onError: (message: string | null) => void }) {
  const [tab, setTab] = useState<Tab>("fixed");
  return (
    <div>
      <Pills label="Mục thi thử" items={TABS} value={tab} onChange={setTab} />
      {tab === "fixed" && <FixedExams level={level} onError={onError} />}
      {tab === "mix" && <MixedExam key={level} level={level} onError={onError} />}
      {tab === "done" && <Sittings />}
      {tab === "stats" && <Stats />}
    </div>
  );
}

function FixedExams({ level, onError }: { level: string; onError: (m: string | null) => void }) {
  const [loaded, setLoaded] = useState<{ level: string; exams: ExamListItem[] | null } | null>(null);
  const [kind, setKind] = useState<(typeof KIND_FILTERS)[number]["key"]>("");
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getJson<ExamListItem[]>(`/api/exams?level=${level}`).then((exams) => {
      if (!cancelled) setLoaded({ level, exams });
    });
    return () => {
      cancelled = true;
    };
  }, [level]);

  if (!loaded || loaded.level !== level) return <p className={empty}>Đang tải…</p>;
  if (!loaded.exams) return <p role="alert" className={empty}>Không tải được danh sách đề thi.</p>;
  const visible = loaded.exams.filter((e) => !kind || e.kind === kind);

  return (
    <div className="mt-3">
      <Pills label="Loại đề" items={KIND_FILTERS} value={kind} onChange={setKind} />
      <div className="mt-4 space-y-3">
        {visible.length === 0 && (
          <p className={empty}>
            Chưa có đề thi cấp {level} nào được công khai{kind ? " thuộc loại này" : ""}.
          </p>
        )}
        {visible.map((exam) => (
          <div key={exam._id} className={`${card} flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between`}>
            <div className="min-w-0">
              <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold text-[var(--foreground)]">
                {exam.title}
                {exam.level && <LevelBadge level={exam.level} />}
              </h3>
              {exam.kind && exam.parts && exam.parts.length > 0 && (
                <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                  {exam.kind === "full" ? "Đề đầy đủ" : "Đề theo phần"} · <span lang="ja">{exam.parts.join(" / ")}</span>
                </p>
              )}
              {exam.description && <p className="mt-1 text-sm text-[var(--muted-foreground)]">{exam.description}</p>}
              <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                {exam.questionCount} câu · {exam.timeLimitMin ? `${exam.timeLimitMin} phút` : "Không giới hạn"}
                {exam.year ? ` · năm ${exam.year}` : ""}
              </p>
            </div>
            <button
              type="button"
              disabled={starting !== null || exam.questionCount === 0}
              onClick={async () => {
                setStarting(exam._id);
                onError(null);
                const problem = await startSitting(`/api/exams/${exam._id}/start`);
                if (problem) {
                  onError(problem);
                  setStarting(null);
                }
              }}
              className={`${btnPrimary} w-full shrink-0 sm:w-auto`}
            >
              {starting === exam._id ? "Đang mở…" : "Làm bài"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function MixedExam({ level, onError }: { level: string; onError: (m: string | null) => void }) {
  const [data, setData] = useState<MixAvailability | null | undefined>(undefined);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getJson<MixAvailability>(`/api/exams/mix-availability?level=${level}`).then((d) => {
      if (!cancelled) setData(d);
    });
    return () => {
      cancelled = true;
    };
  }, [level]);

  if (data === undefined) return <p className={empty}>Đang kiểm tra kho đề…</p>;
  if (!data) return <p role="alert" className={empty}>Không kiểm tra được kho đề.</p>;
  const allReady = data.parts.every((p) => p.ready);

  async function start(key: string, partKeys?: string[]) {
    setStarting(key);
    onError(null);
    const problem = await startSitting("/api/exams/mix/start", { level, partKeys });
    if (problem) {
      onError(problem);
      setStarting(null);
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <div className={`${card} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
        <p className="min-w-0 text-sm text-[var(--muted-foreground)]">
          Trộn câu từ các đề đã công khai <strong className="text-[var(--foreground)]">cùng cấp {level}</strong>, đúng cấu trúc và thời gian của cấp đó. Bài
          đọc và đoạn nghe giữ nguyên cụm.
        </p>
        <button type="button" disabled={!allReady || starting !== null} onClick={() => void start("all")} className={`${btnPrimary} shrink-0`}>
          {starting === "all" ? "Đang tạo…" : `Tạo đề thi thử xáo trộn ${level}`}
        </button>
      </div>
      {data.parts.map((p) => (
        <div key={p.key} className={card}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-[var(--foreground)]" lang="ja">
                {p.titleJa}
              </h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                {p.titleVi} · {p.timeMin} phút · khoảng {p.questions} câu
              </p>
            </div>
            <button
              type="button"
              disabled={!p.ready || starting !== null}
              onClick={() => void start(p.key, [p.key])}
              className="min-h-11 shrink-0 rounded-xl border border-[var(--border)] px-4 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {starting === p.key ? "Đang tạo…" : p.ready ? "Thi phần này" : "Chưa đủ câu"}
            </button>
          </div>
          {!p.ready && (
            <details className="mt-3 text-sm text-[var(--muted-foreground)]">
              <summary className="cursor-pointer">Còn thiếu ở {p.shortages.length} dạng</summary>
              <ul className="mt-2 space-y-1">
                {p.shortages.map((s) => (
                  <li key={s.mondai} className="flex justify-between gap-3">
                    <span lang="ja">{s.nameJa}</span>
                    <span className="tabular-nums">
                      {s.have}/{s.need} câu
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
    </div>
  );
}

function Sittings() {
  const [attempts, setAttempts] = useState<AttemptListItem[] | null | undefined>(undefined);
  useEffect(() => {
    void getJson<AttemptListItem[]>("/api/exams/attempts?mode=exam").then(setAttempts);
  }, []);
  if (attempts === undefined) return <p className={empty}>Đang tải…</p>;
  if (!attempts) return <p role="alert" className={empty}>Không tải được lịch sử làm bài.</p>;
  return <AttemptList attempts={attempts} none="Bạn chưa làm đề nào — chọn một đề ở mục “Đề cố định”." />;
}

function Stats() {
  const [stats, setStats] = useState<ExamStats | null | undefined>(undefined);
  useEffect(() => {
    void getJson<ExamStats>("/api/exams/stats").then(setStats);
  }, []);
  if (stats === undefined) return <p className={empty}>Đang tải…</p>;
  if (!stats) return <p className={empty}>Chưa đủ dữ liệu để thống kê.</p>;
  const rows = (list: { name: string; attempts: number; avgPercent: number }[]) =>
    list.length === 0 ? (
      <p className="mt-3 text-sm text-[var(--muted-foreground)]">—</p>
    ) : (
      <ul className="mt-3 space-y-1 text-sm">
        {list.map((r) => (
          <li key={r.name} className="flex justify-between gap-3">
            <span className="text-[var(--muted-foreground)]">
              {r.name} · {r.attempts} lượt
            </span>
            <span className="font-semibold text-[var(--foreground)]">{r.avgPercent}%</span>
          </li>
        ))}
      </ul>
    );
  return (
    <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
      <div className={card}>
        <h3 className="text-sm font-semibold text-[var(--foreground)]">Tổng</h3>
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">
          Số lượt thi: <span className="font-semibold text-[var(--foreground)]">{stats.attempts}</span>
        </p>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          Điểm trung bình: <span className="font-semibold text-[var(--foreground)]">{stats.avgPercent === null ? "—" : `${stats.avgPercent}%`}</span>
        </p>
        <Link href="/learn/exams?mode=practice" className="mt-3 inline-block text-xs text-[var(--primary)] hover:underline">
          Bài luyện không tính vào đây →
        </Link>
      </div>
      <div className={card}>
        <h3 className="text-sm font-semibold text-[var(--foreground)]">Theo cấp</h3>
        {rows(stats.byLevel.map((l) => ({ name: l.level, attempts: l.attempts, avgPercent: l.avgPercent })))}
      </div>
      <div className={card}>
        <h3 className="text-sm font-semibold text-[var(--foreground)]">Theo nhóm đề</h3>
        {rows(stats.byType.map((t) => ({ name: t.examType, attempts: t.attempts, avgPercent: t.avgPercent })))}
      </div>
    </div>
  );
}
