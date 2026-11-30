import { describe, expect, it } from "vitest";
import { JLPT_STRUCTURE } from "./jlpt-structure.js";
import { mixExamByStructure, type MixCandidate } from "./mixer.js";
import { USES_STIMULUS, type MondaiType } from "./mondai.js";

let n = 0;
/** One servable question of a level; reading forms come with their own passage unless told otherwise. */
function q(level: string, mondai: MondaiType, over: Partial<MixCandidate> = {}): MixCandidate {
  n += 1;
  const listening = mondai.startsWith("listening");
  const passage = !listening && USES_STIMULUS[mondai] ? `p${n}` : undefined;
  return {
    id: `q${n}`,
    mondai,
    level,
    examLevel: level,
    rights: "own",
    prompt: `prompt ${n}`,
    options: [`a${n}`, `b${n}`, `c${n}`, `d${n}`],
    answer: `a${n}`,
    stimulusId: passage,
    stimulus: passage ? { level, rights: "own", body: `body ${n}` } : undefined,
    hasAudio: listening,
    ...over,
  };
}

/** Twice as much of every 大問 of the level as one paper needs. */
const poolOf = (level: string, over: Partial<MixCandidate> = {}): MixCandidate[] =>
  JLPT_STRUCTURE.find((s) => s.level === level)!.parts.flatMap((p) =>
    p.mondai.flatMap((m) => Array.from({ length: m.count * 2 }, () => q(level, m.mondai, over))),
  );

const ids = (r: ReturnType<typeof mixExamByStructure>) => r.sections.flatMap((s) => s.questions);

describe("mixExamByStructure (NP-412)", () => {
  it("builds the paper of the level: its parts, times and counts", () => {
    const r = mixExamByStructure({ level: "N3", pool: poolOf("N3"), seed: 1 });
    const structure = JLPT_STRUCTURE.find((s) => s.level === "N3")!;
    expect(r.shortages).toEqual([]);
    expect(r.sections.map((s) => [s.key, s.timeLimitMin, s.questions.length])).toEqual(
      structure.parts.map((p) => [p.key, p.timeMin, p.questions]),
    );
    expect(new Set(ids(r)).size).toBe(ids(r).length);
  });

  it("builds only the parts asked for", () => {
    const r = mixExamByStructure({ level: "N3", partKeys: ["listening"], pool: poolOf("N3"), seed: 1 });
    expect(r.sections.map((s) => s.key)).toEqual(["listening"]);
  });

  it("is repeatable for a seed and varies between seeds", () => {
    const pool = poolOf("N4");
    const a = ids(mixExamByStructure({ level: "N4", pool, seed: 7 }));
    expect(ids(mixExamByStructure({ level: "N4", pool, seed: 7 }))).toEqual(a);
    expect(ids(mixExamByStructure({ level: "N4", pool, seed: 8 }))).not.toEqual(a);
  });

  it("never draws another level, even when the chosen one is short", () => {
    const own = [q("N2", "kanji-reading"), q("N2", "kanji-reading")];
    const foreign = [
      ...poolOf("N1"),
      ...poolOf("N3"),
      // Mislabelled rows: any one level out of place excludes the question.
      q("N2", "kanji-reading", { level: "N1" }),
      q("N2", "kanji-reading", { examLevel: "" }),
      q("N2", "kanji-reading", { level: undefined }),
      q("N2", "reading-short", { stimulus: { level: "N3", rights: "own", body: "x" } }),
    ];
    for (let seed = 0; seed < 5; seed += 1) {
      const r = mixExamByStructure({ level: "N2", pool: [...foreign, ...own], seed });
      expect(ids(r).sort()).toEqual(own.map((x) => x.id).sort());
      expect(r.shortages).toContainEqual({ part: "language-reading", mondai: "kanji-reading", need: 5, have: 2 });
    }
  });

  it("never gives a learner reference material", () => {
    const own = q("N3", "kanji-reading");
    const pool = [
      own,
      ...poolOf("N3", { rights: "reference" }),
      q("N3", "reading-short", { stimulus: { level: "N3", rights: "reference", body: "r" } }),
    ];
    expect(ids(mixExamByStructure({ level: "N3", pool, seed: 3 }))).toEqual([own.id]);
    const preview = mixExamByStructure({ level: "N3", pool, seed: 3, allowReference: true });
    expect(ids(preview).length).toBeGreaterThan(1);
    expect(preview.rights).toBe("reference");
  });

  it("keeps a passage whole, in group order", () => {
    // N3 内容理解（中文）wants 6 questions: two passages of 3 add up; the passage of 4 does not fit.
    const cluster = (key: string, size: number) =>
      Array.from({ length: size }, (_, i) =>
        q("N3", "reading-mid", { stimulusId: key, stimulus: { level: "N3", rights: "own", body: key }, groupOrder: size - i }),
      );
    const pool = [...cluster("A", 3), ...cluster("B", 4), ...cluster("C", 3)];
    for (let seed = 0; seed < 5; seed += 1) {
      const got = ids(mixExamByStructure({ level: "N3", pool, seed }));
      expect(got).toHaveLength(6);
      for (const start of [0, 3]) {
        const block = got.slice(start, start + 3).map((id) => pool.find((x) => x.id === id)!);
        expect(new Set(block.map((x) => x.stimulusId)).size).toBe(1);
        expect(block.map((x) => x.groupOrder)).toEqual([1, 2, 3]);
      }
    }
  });

  it("drops a whole passage when one of its questions may not be served", () => {
    const stimulus = { level: "N3", rights: "own" as const, body: "s" };
    const pool = [
      q("N3", "reading-mid", { stimulusId: "S", stimulus }),
      q("N3", "reading-mid", { stimulusId: "S", stimulus, rights: "reference" }),
    ];
    expect(ids(mixExamByStructure({ level: "N3", pool, seed: 1 }))).toEqual([]);
  });

  it("leaves out reading without its passage and listening without sound", () => {
    const pool = [q("N3", "reading-short", { stimulusId: undefined, stimulus: undefined }), q("N3", "listening-task", { hasAudio: false })];
    expect(ids(mixExamByStructure({ level: "N3", pool, seed: 1 }))).toEqual([]);
  });

  it("does not repeat the same words, nor a vocabulary answer", () => {
    const same = { prompt: "同じ", options: ["a", "b", "c", "d"], answer: "a" };
    expect(ids(mixExamByStructure({ level: "N3", pool: [q("N3", "context", same), q("N3", "context", same)], seed: 1 }))).toHaveLength(1);
    const sharedAnswer = [q("N3", "context", { answer: "答" }), q("N3", "paraphrase", { answer: "答" })];
    expect(ids(mixExamByStructure({ level: "N3", pool: sharedAnswer, seed: 1 }))).toHaveLength(1);
  });

  it("prefers material the learner has not met", () => {
    const pool = Array.from({ length: 16 }, () => q("N3", "kanji-reading"));
    const seen = new Set(pool.slice(0, 8).map((x) => x.id));
    const got = ids(mixExamByStructure({ level: "N3", pool, seed: 5, seen }));
    expect(got).toHaveLength(8);
    expect(got.filter((id) => seen.has(id))).toEqual([]);
  });
});
