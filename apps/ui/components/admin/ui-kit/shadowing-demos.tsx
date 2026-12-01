"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { ShadowingAdminTabs } from "@/components/admin/shadowing-admin-tabs";
import { PracticeCoach, SentenceNavigator } from "@/components/learn/shadowing-coach";
import { ShadowingHeader } from "@/components/learn/shadowing-header";
import { FeaturedLesson, LessonCard, LessonFace } from "@/components/learn/shadowing-lesson-card";
import { LibraryTabs } from "@/components/learn/shadowing-library-tabs";
import { ShadowingModeTabs } from "@/components/learn/shadowing-mode-tabs";
import { DEFAULT_PREFS, SettingsPanel, type Prefs } from "@/components/learn/shadowing-settings";
import { SubtitleLine, type SubtitleChunk } from "@/components/learn/shadowing-subtitle";
import type { LearnerLesson } from "@/components/learn/shadowing-types";
import { TranscriptJobCard } from "@/components/transcript-job-card";
import { PlaylistBar } from "@/components/learn/shadowing-playlist-bar";
import { PlaylistCard } from "@/components/learn/shadowing-playlist-card";
import { PlaylistRow } from "@/components/learn/shadowing-playlist-row";
import { PracticeStats } from "@/components/learn/shadowing-stats";
import { CardSkeletons, FilterChips, ProgressLine, SHADOW_ICON_NAMES, ShadowIcon } from "@/components/learn/shadowing-ui";

/* Demos of the shadowing components: fixed sample data, no fetch, links do not navigate. */

const SAMPLE: LearnerLesson = {
  _id: "demo",
  title: "仕事がある日の朝のルーティーン — Buổi sáng ngày đi làm",
  description: "Podcast kể về thói quen buổi sáng trước khi đi làm.",
  level: "N3",
  topic: "daily",
  tags: [],
  source: { kind: "tts" },
  segmentCount: 40,
  durationMs: 1_489_000,
  progress: { lastPositionMs: 0, lastSegmentIdx: 11, completedCount: 12 },
};

const CHUNKS: SubtitleChunk[] = [
  { text: "新しい", lemma: "新しい", kind: "word" },
  { text: "仕事", lemma: "仕事", kind: "word" },
  { text: "を", lemma: "を", kind: "particle" },
  { text: "始めました", lemma: "始める", kind: "word" },
  { text: "。", kind: "symbol" },
];

function Still({ children }: { children: ReactNode }) {
  const stop = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) e.preventDefault();
  };
  return <div onClickCapture={stop}>{children}</div>;
}

function ChipsDemo() {
  const [value, setValue] = useState("N4");
  return <FilterChips label="Cấp độ" value={value} onChange={setValue} options={["N5", "N4", "N3"].map((l, i) => ({ value: l, label: l, count: 3 - i }))} />;
}

function CoachDemo() {
  const [step, setStep] = useState<number | null>(null);
  return (
    <div className="max-w-xs">
      <PracticeCoach step={step} onStep={setStep} onNextSentence={() => setStep(0)} />
    </div>
  );
}

function NavigatorDemo() {
  const [from, setFrom] = useState(11);
  return <SentenceNavigator total={316} from={from} to={from + 1} practiced={new Set([8, 9, 10])} onGo={(i) => setFrom(Math.max(0, Math.min(314, i)))} />;
}

function SettingsDemo() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  return <SettingsPanel prefs={prefs} onChange={(patch) => setPrefs((p) => ({ ...p, ...patch }))} />;
}

function SubtitleDemo() {
  const [picked, setPicked] = useState("");
  return (
    <div className="rounded-2xl bg-slate-950 p-5 text-center text-2xl font-semibold leading-loose text-white">
      <SubtitleLine text="新しい仕事を始めました。" chunks={CHUNKS} furigana={false} onPick={(c) => setPicked(c.lemma ?? c.text)} />
      <p className="mt-2 text-xs font-normal text-slate-400">{picked ? `Tra từ: ${picked}` : "Bấm một từ"}</p>
    </div>
  );
}

const PLAYLIST = { _id: "demo", title: "Buổi sáng của người Nhật", description: "Nghe và nói theo từ dễ đến khó.", visibility: "public" as const, count: 3, editable: false };

export const SHADOWING_DEMOS: Record<string, () => ReactNode> = {
  "shadow-icon": () => (
    <ul className="flex flex-wrap gap-3 text-[var(--foreground)]">
      {SHADOW_ICON_NAMES.map((n) => (
        <li key={n} className="flex w-20 flex-col items-center gap-1 rounded-xl border border-[var(--border)] p-2 text-[11px]">
          <ShadowIcon name={n} />
          {n}
        </li>
      ))}
    </ul>
  ),
  "shadow-filter-chips": () => <ChipsDemo />,
  "shadow-transcript-card": () => (
    <div className="grid max-w-3xl items-start gap-3 sm:grid-cols-2">
      <TranscriptJobCard status="running" name={SAMPLE.title} done={2} total={5} message="Đã chép 121 câu." onMinimize={() => undefined} log={[{ at: 0, level: "info", msg: "Đang chép đoạn 10:00–15:00…" }]} />
      <TranscriptJobCard status="error" name={SAMPLE.title} done={1} total={5} message="AI chưa chép lời được — giữ được 58 câu." onMinimize={() => undefined} onClose={() => undefined} />
    </div>
  ),
  "shadow-playlist-card": () => (
    <Still>
      <div className="max-w-xs">
        <PlaylistCard playlist={PLAYLIST} />
      </div>
    </Still>
  ),
  "shadow-playlist-row": () => (
    <Still>
      <ol>
        <PlaylistRow lesson={SAMPLE} index={0} playlistId="demo" edit={{ busy: false, first: true, last: false, onMove: () => undefined, onRemove: () => undefined }} />
      </ol>
    </Still>
  ),
  "shadow-playlist-bar": () => (
    <Still>
      <PlaylistBar playlist={{ ...PLAYLIST, lessons: [{ ...SAMPLE, _id: "a" }, SAMPLE, { ...SAMPLE, _id: "b" }] }} lessonId="demo" mode="listen" />
    </Still>
  ),
  "shadow-stats": () => <PracticeStats videos={12} sentences={340} finished={4} />,
  "shadow-practice-coach": () => <CoachDemo />,
  "shadow-sentence-navigator": () => <NavigatorDemo />,
  "shadow-progress": () => <ProgressLine done={12} total={40} label="Đã luyện 12/40 câu" />,
  "shadow-skeletons": () => <CardSkeletons />,
  "shadow-lesson-card": () => (
    <Still>
      <div className="grid gap-4 sm:grid-cols-2">
        <LessonCard lesson={SAMPLE} />
        <LessonCard lesson={{ ...SAMPLE, progress: null, minPlan: "PRO", locked: true, source: { kind: "audio" } }} />
      </div>
    </Still>
  ),
  "shadow-featured": () => (
    <Still>
      <FeaturedLesson lesson={SAMPLE} eyebrow="Tiếp tục học" />
    </Still>
  ),
  "shadow-lesson-face": () => (
    <div className="max-w-xs">
      <LessonFace kind="tts" level="N5" topic="conversation" segmentCount={12} />
    </div>
  ),
  "shadow-admin-tabs": () => <ShadowingAdminTabs current="lessons" />,
  "shadow-library-tabs": () => (
    <Still>
      <LibraryTabs current="library" />
    </Still>
  ),
  "shadow-mode-tabs": () => (
    <Still>
      <ShadowingModeTabs base="/learn/shadowing/demo" mode="dictation" />
    </Still>
  ),
  "shadow-header": () => (
    <Still>
      <ShadowingHeader lesson={SAMPLE} tabs={<ShadowingModeTabs base="/learn/shadowing/demo" mode="listen" />} />
    </Still>
  ),
  "shadow-settings": () => <SettingsDemo />,
  "shadow-subtitle": () => <SubtitleDemo />,
};
