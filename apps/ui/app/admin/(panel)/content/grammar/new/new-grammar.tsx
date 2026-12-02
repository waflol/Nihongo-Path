"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { GrammarEditor } from "@/components/admin/grammar-editor";

const BACK = "/admin/content/grammar-import";

export function NewGrammar() {
  const router = useRouter();
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <Link href={BACK} className="text-sm font-medium text-[var(--primary)] hover:text-[var(--primary-hover)]">
        ← Về Ngữ pháp
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--foreground)]">Tạo ngữ pháp</h1>
      <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--background-1)] p-4 sm:p-6">
        <GrammarEditor onClose={() => router.push(BACK)} onSaved={() => router.push(BACK)} />
      </div>
    </div>
  );
}
