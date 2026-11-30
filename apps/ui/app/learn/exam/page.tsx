import { redirect } from "next/navigation";

/** The old "Luyện thi" page: now the practice mode of the JLPT area (NP-414). */
export default function LegacyExamRedirect() {
  redirect("/learn/exams?mode=practice");
}
