"use client";

import type { CSSProperties, ReactNode } from "react";
import { JaText } from "@/components/learn/grammar-detail";
import { useGrammarCategories } from "@/lib/use-grammar-categories";
import { levelStyle } from "@/components/learn/level-select";
import {
  BOOKS,
  LEVELS,
  makeViews,
  bookUnits,
  inCategory,
  sectionGrammar,
  selectGrammar,
  type BrowseState,
  type GrammarIndexItem,
} from "@/lib/grammar-catalog";

const chip = (active: boolean) =>
  `shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
    active
      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
      : "border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
  }`;

/* A category card wears `--lv`: the level's colour, else one of a rotating set. */
const card =
  "group relative isolate flex flex-col overflow-hidden rounded-3xl border border-[color-mix(in_srgb,var(--lv)_30%,var(--border))] bg-[var(--background-1)] bg-[linear-gradient(150deg,color-mix(in_srgb,var(--lv)_16%,transparent),transparent_65%)] p-4 text-left transition duration-200 enabled:hover:-translate-y-0.5 enabled:hover:border-[var(--lv)] enabled:hover:shadow-[0_16px_40px_-22px_var(--lv)] disabled:cursor-not-allowed disabled:opacity-50 sm:p-5";
const ACCENTS = ["#8b5cf6", "#10b981", "#f43f5e", "#3b82f6", "#f59e0b", "#06b6d4"];

interface Props {
  items: GrammarIndexItem[];
  state: BrowseState;
  onChange: (next: BrowseState) => void;
  renderRow: (item: GrammarIndexItem) => ReactNode;
  /** Extra controls beside a section title (admin: select the section). */
  sectionAction?: (items: GrammarIndexItem[]) => ReactNode;
  /** Controls shown next to the result count. */
  actions?: ReactNode;
  /** Controls on the right of the view tabs (learner: new cards per day). */
  toolbar?: ReactNode;
}

/** Browse grammar by level, theme, context or textbook; used by learners and admins. */
export function GrammarExplorer({ items, state, onChange, renderRow, sectionAction, actions, toolbar }: Props) {
  const { themes, contexts } = useGrammarCategories();
  const views = makeViews(themes, contexts);
  const view = views.find((v) => v.id === state.view)!;
  const selected = view.list.find((c) => c.id === state.id);
  const listing = state.view === "search" || !!selected;
  const results = selectGrammar(items, state);
  const sections = sectionGrammar(results, state);
  const set = (patch: Partial<BrowseState>) => onChange({ ...state, ...patch });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[var(--border)] pb-3">
      <nav aria-label="Cách phân loại" className="flex gap-2 overflow-x-auto">
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-current={state.view === v.id ? "page" : undefined}
            onClick={() => onChange({ view: v.id, id: "", unit: "", level: "", q: "" })}
            className={chip(state.view === v.id)}
          >
            {v.label}
          </button>
        ))}
      </nav>
      {toolbar}
      </div>

      {!listing && (
        <div
          className={`mt-5 grid gap-3 sm:gap-4 ${
            state.view === "book"
              ? "sm:grid-cols-2 xl:grid-cols-3"
              : state.view === "level"
                ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
                : "grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          }`}
        >
          {view.list.map((c, index) => {
            const inside = items.filter((i) => inCategory(i, state.view, c.id));
            const units = state.view === "book" ? bookUnits(items, c.id).length : 0;
            return (
              <button
                key={c.id}
                type="button"
                disabled={!inside.length}
                onClick={() => set({ id: c.id, unit: "", level: "", q: "" })}
                style={state.view === "level" ? levelStyle(c.id) : ({ "--lv": ACCENTS[index % ACCENTS.length] } as CSSProperties)}
                className={`${card} ${state.view === "level" ? "min-h-40 lg:min-h-56" : ""}`}
              >
                <span
                  aria-hidden="true"
                  lang="ja"
                  className="pointer-events-none absolute -bottom-4 -right-1 -z-10 select-none font-serif text-8xl font-bold leading-none text-[var(--lv)] opacity-10 transition group-hover:opacity-20"
                >
                  {state.view === "level" ? "文" : c.ja.slice(0, 1)}
                </span>
                <span className={`block font-extrabold text-[color-mix(in_srgb,var(--lv)_80%,var(--foreground))] ${state.view === "level" ? "text-4xl lg:text-5xl" : "text-xl"}`}>{c.ja}</span>
                <span className="mt-2 block text-sm font-semibold text-[var(--foreground)]">{c.vi}</span>
                <span className="mt-auto block pt-3 text-xs text-[var(--muted-foreground)]">
                  {inside.length ? `${units ? `${units} bài · ` : ""}${inside.length} mẫu` : "Chưa mở"}
                </span>
                {state.view !== "level" && !!inside.length && (
                  <span className="mt-2 flex flex-wrap gap-1">
                    {LEVELS.map((l) => {
                      const n = inside.filter((i) => i.level === l.id).length;
                      return n ? (
                        <span key={l.id} className="rounded bg-[var(--background)] px-1.5 py-0.5 text-[11px] text-[var(--muted-foreground)]">
                          {l.id} {n}
                        </span>
                      ) : null;
                    })}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {listing && (
        <div className="mt-5 space-y-4">
          {selected && (
            <div>
              <button type="button" onClick={() => set({ id: "", unit: "", level: "", q: "" })} className="text-sm text-[var(--primary)]">
                ← Tất cả {view.label.toLowerCase()}
              </button>
              <h2 className="mt-2 text-2xl font-bold text-[var(--foreground)]">
                {state.view === "level" ? `Ngữ pháp ${selected.id}` : selected.vi}
              </h2>
              <p className="text-sm text-[var(--muted-foreground)]">{state.view === "level" ? selected.vi : selected.ja}</p>
            </div>
          )}

          <div data-frame="bar" className="space-y-3">
            {state.view === "level" && (
              <div className="flex gap-2 overflow-x-auto">
                {LEVELS.map((l) => (
                  <button key={l.id} type="button" onClick={() => set({ id: l.id, q: "" })} className={chip(state.id === l.id)}>{l.id}</button>
                ))}
              </div>
            )}
            {state.view === "book" && (() => {
              const units = bookUnits(items, state.id);
              const cell = (active: boolean) =>
                `rounded-lg border px-2 py-2 text-sm font-bold transition ${
                  active
                    ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_16%,transparent)] text-[var(--primary)]"
                    : "border-[var(--border)] bg-[var(--background-1)] text-[var(--foreground)] hover:border-[var(--primary)]"
                }`;
              return (
                <div role="group" aria-label={`Bài trong ${BOOKS.find((b) => b.id === state.id)?.vi ?? ""}`}>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-[var(--foreground)]">{units.length} bài {BOOKS.find((b) => b.id === state.id)?.vi}</h3>
                    <button type="button" onClick={() => set({ unit: "" })} className={`${chip(!state.unit)} !py-1 !text-xs`}>Mọi bài</button>
                  </div>
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-10 lg:grid-cols-[repeat(15,minmax(0,1fr))]">
                    {units.map((u) => (
                      <button key={u} type="button" aria-pressed={state.unit === u} onClick={() => set({ unit: u })} className={cell(state.unit === u)}>{u}</button>
                    ))}
                  </div>
                </div>
              );
            })()}
            <div className="flex flex-wrap items-center gap-3">
            {state.view !== "level" && state.view !== "book" && (
              <div className="flex gap-2 overflow-x-auto">
                {[{ id: "" }, ...LEVELS].map((l) => (
                  <button key={l.id} type="button" onClick={() => set({ level: l.id })} className={chip(state.level === l.id)}>{l.id || "Mọi cấp"}</button>
                ))}
              </div>
            )}

            <label className="block min-w-60 flex-1">
              <span className="sr-only">Tìm ngữ pháp</span>
              <input
                value={state.q}
                onChange={(e) => set({ q: e.target.value })}
                placeholder="Tìm mẫu câu hoặc nghĩa…"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--background-1)] px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)]"
              />
            </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm text-[var(--muted-foreground)]">{results.length} mẫu</p>
            {actions}
          </div>

          {!results.length && <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">Không tìm thấy mẫu phù hợp.</p>}
          {sections.map((section) => (
            <section key={section.key}>
              {section.title && (
                <div className="mb-2 mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="text-base font-bold text-[var(--foreground)]">{section.title}</h3>
                  {section.ja && <span className="text-sm text-[var(--muted-foreground)]"><JaText text={section.ja} /></span>}
                  <span className="text-xs text-[var(--muted-foreground)]">{section.items.length} mẫu</span>
                  {sectionAction?.(section.items)}
                </div>
              )}
              <ul className="grid grid-cols-1 gap-2">
                {section.items.map((item) => (
                  <li key={item._id} className="min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background-1)] transition hover:border-[var(--primary)] [&>*]:h-full">
                    {renderRow(item)}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
