"use client";

import Link from "next/link";
import { categoryName } from "@/lib/grammar-catalog";
import { useGrammarCategories } from "@/lib/use-grammar-categories";

/** Theme and context chips of one grammar point, each linking to its browse view. */
export function GrammarCategoryTags({ themeIds, contextIds }: { themeIds?: string[]; contextIds?: string[] }) {
  const { themes, contexts } = useGrammarCategories();
  return (
    <>
      {([["theme", themes, themeIds], ["context", contexts, contextIds]] as const).flatMap(([view, list, ids]) =>
        (ids ?? []).map((id) => (
          <Link key={`${view}-${id}`} href={`/learn/grammar?view=${view}&id=${id}`} className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--muted-foreground)] hover:border-[var(--primary)] hover:text-[var(--primary)]">
            {categoryName(list, id)}
          </Link>
        )),
      )}
    </>
  );
}
