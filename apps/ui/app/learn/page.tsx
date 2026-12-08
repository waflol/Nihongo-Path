import type { Metadata } from "next";
import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { FitScreen } from "@/components/fit-screen";
import { TodayStrip } from "@/components/learn/today-strip";
import { ExamStructureSlot } from "@/components/learn/exam-structure-slot";
import { ExamHubTile } from "@/components/learn/exam-hub-tile";
import { ExtraDialog } from "@/components/learn/learn-extras";
import { PushReminderCard } from "@/components/pwa/push-reminder-card";
import { InstallAppCard } from "@/components/pwa/install-app-card";

export const metadata: Metadata = {
  title: "Khu học tập",
  description: "Khu học tập 3 trụ cột: Từ vựng, Ngữ pháp, Kanji và Luyện thi JLPT.",
  robots: { index: false, follow: true },
};

const SERIF = '"Yu Mincho","Hiragino Mincho ProN","Noto Serif JP","Shippori Mincho",serif';

type PillarCard = {
  kanji: string;
  title: string;
  desc: string;
  /** Accent colour of the pillar card. */
  color: string;
  href: string;
  studyHref: string;
  reviewHref: string;
  practiceHref: string;
};

const PILLARS: PillarCard[] = [
  {
    kanji: "語",
    color: "#8b5cf6",
    title: "Từ vựng",
    desc: "Bộ thẻ cá nhân, học từ mới, ôn tập FSRS và bài tập.",
    href: "/learn/vocab",
    studyHref: "/learn/vocab/study",
    reviewHref: "/learn/vocab/review",
    practiceHref: "/learn/vocab/exercises",
  },
  {
    kanji: "文",
    color: "#10b981",
    title: "Ngữ pháp",
    desc: "Mẫu ngữ pháp N5–N1, flashcard học mới, ôn tập và bài tập.",
    href: "/learn/grammar",
    studyHref: "/learn/grammar/study",
    reviewHref: "/learn/grammar/review",
    practiceHref: "/learn/grammar/practice",
  },
  {
    kanji: "漢",
    color: "#f43f5e",
    title: "Kanji",
    desc: "Tra cứu N5–N1, nét viết KanjiVG, Hán Việt, ôn tập và bài tập.",
    href: "/learn/kanji",
    studyHref: "/learn/kanji/study",
    reviewHref: "/learn/kanji/review",
    practiceHref: "/learn/kanji/practice",
  },
];

type ExamTile = {
  href: string | null;
  kanji: string;
  title: string;
  desc: string;
};

const EXAM_TILES: ExamTile[] = [
  { href: "/learn/shadowing", kanji: "声", title: "Shadowing", desc: "Nghe, phát lặp và nói theo câu tiếng Nhật." },
  { href: "/learn/kaiwa", kanji: "話", title: "AI Kaiwa", desc: "Gọi video 1-1, luyện hội thoại tự nhiên và chấm điểm." },
];

export default function LearnPage() {
  return (
    <div
      data-learn
      className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-col px-4 pb-4 pt-3 sm:px-8 sm:py-5 lg:min-h-[calc(100dvh-65px)] lg:px-10 lg:py-8"
    >
      <FitScreen lg media="(min-width: 1024px)" />
      <div className="flex shrink-0 items-center justify-between gap-3 max-lg:rounded-3xl max-lg:border max-lg:border-[var(--border)] max-lg:bg-[var(--background-1)] max-lg:p-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            style={{ fontFamily: SERIF }}
            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-lg font-bold text-[var(--primary-foreground)] lg:size-10 lg:text-xl"
          >
            学
          </span>
          <TodayStrip />
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
          <ExtraDialog
            ariaLabel="Nhắc ôn tập & cài ứng dụng"
            title="Nhắc ôn tập & cài ứng dụng"
            className="w-10 shrink-0 sm:w-auto sm:px-3.5"
            label={
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 sm:size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
            }
          >
            <PushReminderCard />
            <InstallAppCard />
          </ExtraDialog>
        </div>
      </div>

      <div className="mt-4 flex flex-1 flex-col gap-4 sm:mt-5">
        {/* Cấp muốn thi và cấu trúc đề của cấp đó */}
        <Suspense fallback={null}>
          <ExamStructureSlot />
        </Suspense>

        {/* Hàng trên: 3 trụ cột đối xứng, trên màn lớn giãn cho vừa chiều cao */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4 lg:max-h-[22rem] lg:flex-1">
          {PILLARS.map((p) => (
            <div
              key={p.title}
              style={{ "--accent": p.color } as CSSProperties}
              className="group/card relative isolate flex flex-col justify-between gap-4 overflow-hidden rounded-3xl border border-[color-mix(in_srgb,var(--accent)_28%,var(--border))] bg-[var(--background-1)] bg-[linear-gradient(150deg,color-mix(in_srgb,var(--accent)_18%,transparent),transparent_60%)] p-4 transition duration-300 hover:-translate-y-0.5 hover:border-[var(--accent)] hover:shadow-[0_18px_48px_-20px_var(--accent)] lg:min-h-[15rem] lg:p-6"
            >
              <span
                aria-hidden="true"
                style={{ fontFamily: SERIF }}
                className="pointer-events-none absolute -bottom-6 -right-2 -z-10 select-none text-[9rem] font-bold leading-none text-[var(--accent)] opacity-[0.07] transition duration-500 group-hover/card:opacity-15 lg:bottom-auto lg:right-5 lg:top-4 lg:text-[7.5rem]"
              >
                {p.kanji}
              </span>
              <Link href={p.href} className="group flex items-start gap-3 lg:flex-col lg:gap-4">
                <span
                  aria-hidden="true"
                  style={{ fontFamily: SERIF }}
                  className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-2xl font-bold text-white shadow-lg lg:size-16 lg:text-3xl"
                >
                  {p.kanji}
                </span>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold tracking-tight text-[var(--foreground)] group-hover:text-[color-mix(in_srgb,var(--accent)_75%,var(--foreground))] lg:text-3xl">
                    {p.title}
                  </h2>
                  <p className="mt-1 max-w-[30ch] text-[13px] leading-snug text-[var(--muted-foreground)] lg:text-base lg:leading-relaxed">
                    {p.desc}
                  </p>
                </div>
              </Link>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { href: p.studyHref, label: "Học mới" },
                  { href: p.reviewHref, label: "Ôn tập" },
                  { href: p.practiceHref, label: "Bài tập" },
                ].map((action, i) => (
                  <Link
                    key={action.label}
                    href={action.href}
                    className={`rounded-xl px-2 py-2.5 text-center text-sm font-semibold backdrop-blur transition ${
                      i === 0
                        ? "bg-[color-mix(in_srgb,var(--accent)_85%,black)] text-white hover:bg-[color-mix(in_srgb,var(--accent)_70%,black)]"
                        : "border border-[color-mix(in_srgb,var(--accent)_35%,var(--border))] bg-[color-mix(in_srgb,var(--background-1)_70%,transparent)] text-[var(--foreground)] hover:border-[var(--accent)]"
                    }`}
                  >
                    {action.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Hàng dưới: Luyện thi & mở rộng */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <div className="sm:col-span-2">
            <ExamHubTile />
          </div>
          <div className="flex flex-col gap-3">
          {EXAM_TILES.map((t) =>
            t.href ? (
              <Link
                key={t.title}
                href={t.href}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-3.5 transition hover:border-[color-mix(in_srgb,var(--primary)_45%,var(--border))]"
              >
                <span
                  aria-hidden="true"
                  style={{ fontFamily: SERIF }}
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--primary)_13%,transparent)] text-xl font-bold text-[var(--primary)]"
                >
                  {t.kanji}
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--foreground)]">{t.title}</h2>
                  <p className="mt-0.5 line-clamp-1 text-xs text-[var(--muted-foreground)]">{t.desc}</p>
                </div>
              </Link>
            ) : (
              <div
                key={t.title}
                className="flex items-center gap-3 rounded-2xl border border-dashed border-[var(--border)] p-3.5 opacity-80"
              >
                <span
                  aria-hidden="true"
                  style={{ fontFamily: SERIF }}
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-xl font-bold text-[var(--primary)]"
                >
                  {t.kanji}
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[var(--foreground)]">{t.title}</h2>
                  <p className="mt-0.5 line-clamp-1 text-xs text-[var(--muted-foreground)]">{t.desc}</p>
                </div>
              </div>
            ),
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
