"use client";

import { useSyncExternalStore } from "react";
import { CONTEXTS, THEMES, type Category } from "./grammar-catalog";

interface Snapshot {
  themes: Category[];
  contexts: Category[];
}
interface ApiCategory {
  slug: string;
  ja?: string;
  vi: string;
}

/** Until the list arrives (or if it cannot be read) the built-in defaults are shown. */
let snapshot: Snapshot = { themes: THEMES, contexts: CONTEXTS };
let started = false;
const listeners = new Set<() => void>();

const toCategories = (rows: ApiCategory[] | undefined, fallback: Category[]): Category[] =>
  rows ? rows.map((r) => ({ id: r.slug, ja: r.ja ?? "", vi: r.vi })) : fallback;

async function load(): Promise<void> {
  const res = await fetch("/api/grammar/categories", { cache: "no-store" }).catch(() => null);
  if (!res?.ok) return;
  const data = (await res.json().catch(() => null)) as { themes?: ApiCategory[]; contexts?: ApiCategory[] } | null;
  if (!data) return;
  snapshot = { themes: toCategories(data.themes, THEMES), contexts: toCategories(data.contexts, CONTEXTS) };
  listeners.forEach((l) => l());
}

/** Re-read the list after an admin changed it. */
export const reloadGrammarCategories = load;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!started) {
    started = true;
    void load();
  }
  return () => void listeners.delete(listener);
}

/** Admin-managed grammar themes and contexts. */
export function useGrammarCategories(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}
