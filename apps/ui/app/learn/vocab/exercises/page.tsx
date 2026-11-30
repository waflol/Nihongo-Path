import type { Metadata } from "next";
import { Suspense } from "react";
import { ExercisesConsole } from "@/components/learn/exercises-console";
import { PillarNav } from "@/components/learn/pillar-nav";

export const metadata: Metadata = {
  title: "Bài tập từ vựng",
  description: "Luyện tập từ vựng ưu tiên theo SRS hoặc luyện tự do theo bộ thẻ.",
  robots: { index: false, follow: true },
};

type Search = Promise<{ mode?: string }>;

/** `?mode=exam` drills the six JLPT-style 問題 forms from the learner's decks. */
export default function VocabExercisesPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <PillarNav pillar="vocab" />
      <Suspense fallback={null}>
        <Console searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Console({ searchParams }: { searchParams: Search }) {
  const exam = (await searchParams).mode === "exam";
  return <ExercisesConsole key={String(exam)} variant={exam ? "exam" : "exercises"} />;
}
