import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { ExamsService } from "./exams.service.js";

/**
 * Practice sittings (NP-413) against an in-memory model: the answer of a
 * question is revealed only once it is checked, a check cannot be redone, and
 * mock-exam lists never include practice.
 */
type Row = Record<string, any>;

const eq = (a: unknown, b: unknown) => String(a) === String(b);
function matches(row: Row, filter: Row): boolean {
  return Object.entries(filter).every(([key, want]) => {
    const have = key.split(".").reduce<any>((v, k) => v?.[k], row);
    if (want && typeof want === "object" && !(want instanceof Types.ObjectId)) {
      if ("$in" in want) return (want.$in as unknown[]).some((w) => eq(have, w));
      if ("$size" in want) return (have ?? []).length === want.$size;
      if ("$exists" in want) return (have !== undefined) === want.$exists;
      if ("$ne" in want) return Array.isArray(have) ? !have.includes(want.$ne) : have !== want.$ne;
    }
    return eq(have, want);
  });
}

function table(rows: Row[]) {
  const query = (found: () => unknown) => {
    const q = { select: () => q, sort: () => q, limit: () => q, lean: () => q, exec: async () => found() };
    return q;
  };
  return {
    rows,
    find: (f: Row = {}) => query(() => rows.filter((r) => matches(r, f))),
    findOne: (f: Row) => query(() => rows.find((r) => matches(r, f)) ?? null),
    findById: (id: unknown) => query(() => rows.find((r) => eq(r._id, id)) ?? null),
    create: async (doc: Row) => {
      const row = { _id: new Types.ObjectId(), ...structuredClone({ ...doc, user: undefined, exam: undefined }), user: doc.user, exam: doc.exam };
      rows.push(row);
      return row;
    },
    updateOne: (f: Row, update: Row) =>
      query(() => {
        const row = rows.find((r) => matches(r, f));
        if (!row) return { matchedCount: 0 };
        for (const [key, value] of Object.entries(update.$set ?? {})) {
          const [head, tail] = key.split(".");
          if (tail) row[head] = { ...row[head], [tail]: value };
          else row[head] = value;
        }
        for (const [key, value] of Object.entries(update.$addToSet ?? {})) row[key] = [...new Set([...(row[key] ?? []), value])];
        return { matchedCount: 1 };
      }),
  };
}

function world() {
  const questions = [0, 1, 2].map((i) => ({
    _id: new Types.ObjectId(),
    kind: "reading-pick",
    prompt: `p${i}`,
    options: ["a", "b", "c", "d"],
    answer: "b",
    explain: `because ${i}`,
    mondai: "kanji-reading",
    section: "vocab",
  }));
  const exam: Row = {
    _id: new Types.ObjectId(),
    title: "unit",
    kind: "practice",
    status: "PUBLISHED",
    rights: "own",
    level: "N3",
    questions: questions.map((q) => q._id),
    shuffle: { questions: false, options: false },
    timeLimitMin: 5,
  };
  const t = { bank: table(questions), exams: table([exam]), attempts: table([]), user: table([]), stimuli: table([]) };
  const svc = new ExamsService(t.bank as never, t.exams as never, t.attempts as never, t.user as never, t.stimuli as never, {} as never);
  const caller = { sub: new Types.ObjectId().toString(), role: "USER" as const, lang: "vi" };
  const qid = (i: number) => String(questions[i]._id);
  return { svc, t, caller, examId: String(exam._id), exam, qid };
}

/** Every key of a payload, at any depth. */
const keysOf = (v: unknown): string[] =>
  v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => [k, ...keysOf(x)]) : [];
const SECRET = ["answer", "explain", "correct", "correctIndex"];

describe("practice sittings (NP-413)", () => {
  it("is untimed and reveals nothing before a check (P4-SEC-01)", async () => {
    const { svc, caller, examId } = world();
    const sit = await svc.start(caller, examId);
    expect([sit.mode, sit.deadlineMs, sit.checked]).toEqual(["practice", null, {}]);
    expect(keysOf(sit).filter((k) => SECRET.includes(k))).toEqual([]);
  });

  it("reveals only the checked question, and a second check changes nothing", async () => {
    const { svc, caller, examId, qid } = world();
    const sit = await svc.start(caller, examId);
    const first = await svc.check(caller, sit.attemptId, qid(0), 0);
    expect(first).toMatchObject({ correct: false, correctIndex: 1, given: 0, explain: "because 0" });
    expect(await svc.check(caller, sit.attemptId, qid(0), 1)).toEqual(first);
    const again = await svc.getAttempt(caller, sit.attemptId);
    expect(Object.keys(again.checked!)).toEqual([qid(0)]);
    expect(JSON.stringify(again)).not.toMatch(/because [12]/);
  });

  it("keeps draft and submit from writing answers, and hides unchecked ones afterwards", async () => {
    const { svc, caller, examId, qid, t } = world();
    const sit = await svc.start(caller, examId);
    await svc.check(caller, sit.attemptId, qid(0), 0);
    await svc.saveDraft(caller, sit.attemptId, { answers: { [qid(0)]: 1, [qid(1)]: 1 } });
    const done = await svc.submit(caller, sit.attemptId, { [qid(0)]: 1, [qid(2)]: 1 });
    expect(t.attempts.rows[0].answers).toEqual({ [qid(0)]: 0 });
    expect([done.score, done.total]).toEqual([0, 3]);
    expect(done.results[1]).toMatchObject({ correctIndex: -1, correct: false });
    expect(done.results[1].explain).toBeUndefined();
    await expect(svc.check(caller, sit.attemptId, qid(1), 1)).rejects.toThrow(BadRequestException);
  });

  it("refuses another learner, a foreign question and a timed exam", async () => {
    const { svc, caller, examId, qid, exam } = world();
    const sit = await svc.start(caller, examId);
    const other = { ...caller, sub: new Types.ObjectId().toString() };
    await expect(svc.check(other, sit.attemptId, qid(0), 1)).rejects.toThrow(NotFoundException);
    await expect(svc.check(caller, sit.attemptId, new Types.ObjectId().toString(), 1)).rejects.toThrow(BadRequestException);
    exam.kind = "full";
    const mock = await svc.start(other, examId);
    await expect(svc.check(other, mock.attemptId, qid(0), 1)).rejects.toThrow(/luyện tập/);
  });

  it("retries only the wrong answers", async () => {
    const { svc, caller, examId, qid } = world();
    const sit = await svc.start(caller, examId);
    await svc.check(caller, sit.attemptId, qid(0), 1);
    await svc.check(caller, sit.attemptId, qid(2), 3);
    const retry = await svc.start(caller, examId, { retryWrongFromAttemptId: sit.attemptId });
    expect(retry.attemptId).not.toBe(sit.attemptId);
    expect(retry.questions.map((q) => q.qid)).toEqual([qid(2)]);
    expect((await svc.getAttempt(caller, sit.attemptId)).status).toBe("submitted");
    await svc.check(caller, retry.attemptId, qid(2), 1);
    await expect(svc.start(caller, examId, { retryWrongFromAttemptId: retry.attemptId })).rejects.toThrow(/câu sai/);
  });

  it("keeps practice out of the mock history", async () => {
    const { svc, caller, examId } = world();
    await svc.start(caller, examId);
    expect(await svc.listAttempts(caller)).toEqual([]);
    expect(await svc.listAttempts(caller, "practice")).toHaveLength(1);
  });

  it("keeps an exam built for one learner away from everyone else", async () => {
    const { svc, caller, examId, exam } = world();
    exam.status = "DRAFT";
    exam.generated = { kind: "quick", forUser: caller.sub };
    await expect(svc.start({ ...caller, sub: new Types.ObjectId().toString(), role: "ADMIN" as never }, examId)).rejects.toThrow(NotFoundException);
    expect((await svc.start(caller, examId)).status).toBe("in_progress");
  });
});
