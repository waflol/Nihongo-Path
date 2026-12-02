/**
 * Pure prompt & response parser for AI shadowing pronunciation & pitch accent
 * evaluation. Tested without services.
 */

export type WordEvalStatus = "ok" | "pitch" | "error";

export interface WordEvaluation {
  text: string;
  reading: string;
  status: WordEvalStatus;
  pitchPattern: string;
  feedback: string;
}

export interface PitchPoint {
  label: string;
  native: number;
  user: number;
}

export interface ShadowingEvaluation {
  overallScore: number;
  metrics: {
    pronunciation: number;
    pitch: number;
    fluency: number;
    completeness: number;
  };
  summary: string;
  words: WordEvaluation[];
  pitchCurve: PitchPoint[];
}

const clampScore = (v: unknown, fallback = 0): number => {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
};

export function evaluatePrompt(expectedText: string, reading?: string, translation?: string): string {
  return [
    "You are a strict, encouraging Japanese pronunciation & pitch accent (高低アクセント) coach for Vietnamese learners.",
    "Listen to the learner's shadowing audio and compare it against the expected Japanese sentence(s):",
    `- Expected Japanese: ${expectedText}`,
    reading ? `- Reading (kana): ${reading}` : "",
    translation ? `- Vietnamese meaning: ${translation}` : "",
    "Evaluate pronunciation accuracy, Japanese pitch accent (nhấn nhá), speaking fluency/rhythm, and completeness.",
    "Return JSON only with this exact shape:",
    "{",
    '  "overallScore": number (0-100),',
    '  "metrics": { "pronunciation": number, "pitch": number, "fluency": number, "completeness": number },',
    '  "summary": string (1-2 concise sentences in Vietnamese summarizing strengths and what to improve),',
    '  "words": [',
    '    { "text": string, "reading": string, "status": "ok" | "pitch" | "error", "pitchPattern": string (e.g. "H-L-L (Atamadaka)" or "L-H-H"), "feedback": string (concise Vietnamese tip) }',
    "  ],",
    '  "pitchCurve": [',
    '    { "label": string (short kana/word chunk), "native": number (0-100), "user": number (0-100) }',
    "  ] (6 to 10 ordered points across the utterance showing relative pitch height of native vs learner)",
    "}",
    'Use "ok" when accurate, "pitch" when segmental sounds are fine but pitch accent is off, and "error" when mispronounced, swallowed, or missing.',
  ]
    .filter(Boolean)
    .join("\n");
}

export function readEvaluation(answer: string): ShadowingEvaluation | null {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(/\{[\s\S]*\}/.exec(answer)?.[0] ?? "") as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;

  const metricsRaw = (raw.metrics ?? {}) as Record<string, unknown>;
  const metrics = {
    pronunciation: clampScore(metricsRaw.pronunciation, 0),
    pitch: clampScore(metricsRaw.pitch, 0),
    fluency: clampScore(metricsRaw.fluency, 0),
    completeness: clampScore(metricsRaw.completeness, 0),
  };

  const overallScore = clampScore(
    raw.overallScore,
    Math.round((metrics.pronunciation + metrics.pitch + metrics.fluency + metrics.completeness) / 4),
  );

  const summary = typeof raw.summary === "string" ? raw.summary.trim().slice(0, 400) : "";

  const words: WordEvaluation[] = Array.isArray(raw.words)
    ? raw.words
        .map((w) => (w ?? {}) as Record<string, unknown>)
        .map((w) => {
          const status: WordEvalStatus = w.status === "pitch" || w.status === "error" ? w.status : "ok";
          return {
            text: typeof w.text === "string" ? w.text.trim() : "",
            reading: typeof w.reading === "string" ? w.reading.trim() : "",
            status,
            pitchPattern: typeof w.pitchPattern === "string" ? w.pitchPattern.trim() : "",
            feedback: typeof w.feedback === "string" ? w.feedback.trim() : "",
          };
        })
        .filter((w) => w.text.length > 0)
    : [];

  const pitchCurve: PitchPoint[] = Array.isArray(raw.pitchCurve)
    ? raw.pitchCurve
        .map((p) => (p ?? {}) as Record<string, unknown>)
        .map((p) => ({
          label: typeof p.label === "string" ? p.label.trim() : "",
          native: clampScore(p.native, 50),
          user: clampScore(p.user, 50),
        }))
        .filter((p) => p.label.length > 0)
    : [];

  return { overallScore, metrics, summary, words, pitchCurve };
}
