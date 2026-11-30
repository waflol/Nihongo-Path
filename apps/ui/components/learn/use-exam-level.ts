"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { JLPT_LEVELS } from "@/components/learn/level-select";

/**
 * The JLPT level the learner is preparing for (NP-411): kept on the account
 * (`User.targetLevel`) and mirrored on this device so it holds offline and
 * between tabs.
 */

const KEY = "jlpt-exam-level";
const CHANGED = "jlpt-exam-level-changed";
export const DEFAULT_EXAM_LEVEL = "N3";
/** Used when storage is unavailable, so a pick still holds until a reload. */
let memory = "";
/** A pick made in this tab is newer than any level a page was rendered with. */
let pickedHere = false;

const isLevel = (v: string) => (JLPT_LEVELS as readonly string[]).includes(v);

function read(): string {
  try {
    const v = localStorage.getItem(KEY) ?? memory;
    return isLevel(v) ? v : "";
  } catch {
    return memory;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange); // another tab
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function write(level: string) {
  memory = level;
  try {
    localStorage.setItem(KEY, level);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** Save the level on the account. `false` when the server did not take it. */
export async function saveTargetLevel(level: string): Promise<boolean> {
  if (!isLevel(level)) return false;
  pickedHere = true;
  write(level);
  const res = await fetch("/api/account", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ targetLevel: level }),
  }).catch(() => null);
  return !!res?.ok;
}

/**
 * `[level, pick]`. `accountLevel` is the account's level as the server rendered
 * the page; it wins over this device's memory. `""` until one is known.
 */
export function useExamLevel(accountLevel?: string | null): [string, (level: string) => void] {
  const stored = useSyncExternalStore(subscribe, read, () => "");
  const account = accountLevel && isLevel(accountLevel) ? accountLevel : "";

  useEffect(() => {
    if (account && !pickedHere && read() !== account) write(account);
  }, [account]);

  const pick = useCallback((level: string) => void saveTargetLevel(level), []);
  return [pickedHere ? stored || account : account || stored, pick];
}
