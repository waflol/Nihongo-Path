import { type QuestionRights } from "../flashcards/schemas/exercise-question.schema.js";
import { JLPT_STRUCTURE, type JlptPart } from "./jlpt-structure.js";
import { contentHashOf, USES_STIMULUS, type MondaiType } from "./mondai.js";
import { mixSeed, seededOrder } from "./shuffle.js";

/**
 * Building a mock exam out of published exams of ONE level (NP-412,
 * plan-exam-hub §2.2). Pure: the same pool and seed give the same exam.
 *
 * Two rules never bend, even when the pool runs short: nothing of another level
 * (or of no level) is drawn, and a learner never gets `reference` material (Q-12).
 */

export interface MixCandidate {
  id: string;
  mondai?: string | null;
  /** Level of the question row and of the exam it was found in — both must match. */
  level?: string | null;
  examLevel?: string | null;
  rights?: QuestionRights | null;
  prompt: string;
  options: string[];
  answer: string;
  stimulusId?: string | null;
  /** Level / rights / body of that passage; absent when the row is gone. */
  stimulus?: { level?: string | null; rights?: QuestionRights | null; body: string } | null;
  groupOrder?: number | null;
  hasAudio?: boolean;
}

export interface MixShortage {
  part: JlptPart["key"];
  mondai: MondaiType;
  need: number;
  have: number;
}

export interface MixedSection {
  key: JlptPart["key"];
  title: string;
  timeLimitMin: number;
  questions: string[];
}

export interface MixResult {
  sections: MixedSection[];
  /** 大問 the pool cannot fill; their parts are listed here but still built as far as they go. */
  shortages: MixShortage[];
  rights: QuestionRights;
}

export interface MixInput {
  level: string;
  /** Parts to build; absent = the whole paper. */
  partKeys?: string[];
  pool: MixCandidate[];
  seed: number;
  /** Questions the learner met in recent sittings: drawn only when nothing newer fits. */
  seen?: Set<string>;
  /** Content admins previewing: also draw `reference` material. */
  allowReference?: boolean;
}

/** A question alone, or a passage with all of its questions — drawn whole or not at all. */
export interface MixUnit {
  ids: string[];
  /** What makes two units the same material. */
  contentKeys: string[];
  answers: string[];
}

/** How far over the usual count (a 目安) a 大問 may go when no set of passages adds up exactly. */
const OVERSHOOT = 2;

const norm = (s: string): string => s.normalize("NFKC").replace(/\s+/g, "").toLowerCase();

const levelIs = (value: string | null | undefined, level: string): boolean => value?.trim().toUpperCase() === level;

/** The units of one 大問 that this level may serve. */
export function unitsOf(pool: MixCandidate[], level: string, mondai: MondaiType, allowReference = false): MixUnit[] {
  const allowed = (r: QuestionRights | null | undefined) => allowReference || (r ?? "own") !== "reference";
  const clusters = new Map<string, MixCandidate[]>();
  /** Passages with a question that may not be served: the whole cluster is out. */
  const spoiled = new Set<string>();
  const seenIds = new Set<string>();
  for (const q of pool) {
    if (q.mondai !== mondai || seenIds.has(q.id)) continue;
    seenIds.add(q.id);
    const listening = mondai.startsWith("listening");
    const fine =
      levelIs(q.level, level) &&
      levelIs(q.examLevel, level) &&
      allowed(q.rights) &&
      (!q.stimulusId || (!!q.stimulus && levelIs(q.stimulus.level, level) && allowed(q.stimulus.rights))) &&
      // A reading question without its passage, or a listening one without sound, cannot be answered.
      (listening ? !!q.hasAudio : !USES_STIMULUS[mondai] || !!q.stimulusId);
    if (!fine) {
      if (q.stimulusId) spoiled.add(q.stimulusId);
      continue;
    }
    const key = q.stimulusId ?? `solo:${q.id}`;
    const list = clusters.get(key);
    if (list) list.push(q);
    else clusters.set(key, [q]);
  }

  const units: MixUnit[] = [];
  const taken = new Set<string>();
  for (const [key, list] of clusters) {
    if (spoiled.has(key)) continue;
    const ordered = [...list].sort((a, b) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0));
    const contentKeys = ordered.map((q) =>
      contentHashOf(q.stimulus ? `${norm(q.stimulus.body)}|${q.prompt}` : q.prompt, q.options),
    );
    // Two imports of the same paper give the same material twice: one is enough.
    if (contentKeys.every((k) => taken.has(k))) continue;
    for (const k of contentKeys) taken.add(k);
    units.push({ ids: ordered.map((q) => q.id), contentKeys, answers: ordered.map((q) => norm(q.answer)) });
  }
  return units;
}

/**
 * The units to use for `need` questions, in preference order: exactly `need`,
 * else just over it (at most {@link OVERSHOOT}), else as close below as possible.
 */
function pickUnits(units: MixUnit[], need: number): MixUnit[] {
  // best[n] = the first way found to reach n questions, earlier units preferred.
  const best = new Map<number, number[]>([[0, []]]);
  for (let i = 0; i < units.length && !best.has(need); i += 1) {
    const size = units[i].ids.length;
    for (const [n, used] of [...best.entries()]) {
      const next = n + size;
      if (next <= need + OVERSHOOT && !best.has(next)) best.set(next, [...used, i]);
    }
  }
  const reached = [...best.keys()];
  const over = reached.filter((n) => n >= need);
  const total = over.length > 0 ? Math.min(...over) : Math.max(...reached);
  return best.get(total)!.map((i) => units[i]);
}

export function mixExamByStructure(input: MixInput): MixResult {
  const level = input.level.trim().toUpperCase();
  const structure = JLPT_STRUCTURE.find((s) => s.level === level);
  if (!structure) throw new Error(`Unknown JLPT level: ${input.level}`);
  const parts = structure.parts.filter((p) => !input.partKeys?.length || input.partKeys.includes(p.key));
  const seen = input.seen ?? new Set<string>();

  const shortages: MixShortage[] = [];
  const sections: MixedSection[] = [];
  const usedContent = new Set<string>();
  const usedRights = new Map(input.pool.map((q) => [q.id, [q.rights ?? "own", q.stimulus?.rights ?? "own"]]));

  for (const part of parts) {
    const questions: string[] = [];
    /** Answers already used in this part's vocabulary 大問. */
    const vocabAnswers = new Set<string>();
    for (const m of part.mondai) {
      const units = unitsOf(input.pool, level, m.mondai, input.allowReference);
      const shuffled = seededOrder(mixSeed(input.seed, `${part.key}:${m.mondai}`), units.length).map((i) => units[i]);
      const seenIn = (u: MixUnit) => u.ids.filter((id) => seen.has(id)).length;
      // Stable sort: unmet material first, random within the same freshness.
      const ranked = shuffled.sort((a, b) => seenIn(a) - seenIn(b));
      const open: MixUnit[] = [];
      const answersHere = new Set(vocabAnswers);
      for (const u of ranked) {
        if (u.contentKeys.some((k) => usedContent.has(k))) continue;
        if (m.section === "vocab") {
          if (u.answers.some((a) => answersHere.has(a))) continue;
          for (const a of u.answers) answersHere.add(a);
        }
        open.push(u);
      }
      const picked = pickUnits(open, m.count);
      let have = 0;
      for (const u of picked) {
        for (const k of u.contentKeys) usedContent.add(k);
        if (m.section === "vocab") for (const a of u.answers) vocabAnswers.add(a);
        questions.push(...u.ids);
        have += u.ids.length;
      }
      if (have < m.count) shortages.push({ part: part.key, mondai: m.mondai, need: m.count, have });
    }
    if (questions.length > 0) {
      sections.push({ key: part.key, title: part.titleJa, timeLimitMin: part.timeMin, questions });
    }
  }

  const rights = sections.flatMap((s) => s.questions).flatMap((id) => usedRights.get(id) ?? []);
  return {
    sections,
    shortages,
    rights: rights.includes("reference") ? "reference" : rights.includes("licensed") ? "licensed" : "own",
  };
}
