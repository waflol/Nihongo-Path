import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ExamsConsole } from "@/components/learn/exams-console";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];

/**
 * Server gate for `/learn/exams` (NP-414). Signed out → `/login?from=…`; the
 * console is a client component that talks to the `/api/exams/…` gateway (the
 * access token stays server-side, P2-UI-05).
 */
export async function LearnExamsGate({ searchParams }: { searchParams: Promise<{ mode?: string; level?: string }> }) {
  // Awaited here, inside the page's Suspense, so the route is not blocked on it.
  const { mode, level } = await searchParams;
  const session = await getSession();

  if (!session.authenticated) {
    redirect("/login?from=/learn/exams");
  }

  const wanted = typeof level === "string" ? level.toUpperCase() : "";
  return (
    <ExamsConsole
      // A link to another view of this page starts the console over.
      key={`${mode}:${wanted}`}
      initialMode={mode === "practice" ? "practice" : "mock"}
      initialLevel={LEVELS.includes(wanted) ? wanted : undefined}
      accountLevel={session.user?.targetLevel ?? null}
    />
  );
}
