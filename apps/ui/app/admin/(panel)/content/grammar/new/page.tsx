import type { Metadata } from "next";
import { NewGrammar } from "./new-grammar";

export const metadata: Metadata = {
  title: "Tạo ngữ pháp",
  robots: { index: false, follow: false },
};

/** Creating a grammar point has its own page; the role gate lives in the panel layout. */
export default function NewGrammarPage() {
  return <NewGrammar />;
}
