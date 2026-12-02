/** Shapes of the shadowing API (NP-703) as the learner and admin pages use them. */

export const SHADOWING_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;

/** Topics of the video library (the same slugs as the API). */
export const SHADOWING_TOPICS = [
  { value: "daily", label: "Đời sống" },
  { value: "conversation", label: "Hội thoại" },
  { value: "work", label: "Công việc" },
  { value: "travel", label: "Du lịch" },
  { value: "culture", label: "Văn hoá" },
  { value: "food", label: "Ẩm thực" },
  { value: "news", label: "Tin tức" },
  { value: "jlpt", label: "Luyện JLPT" },
  { value: "entertainment", label: "Giải trí" },
  { value: "other", label: "Khác" },
] as const;
export const topicLabel = (topic?: string) => SHADOWING_TOPICS.find((t) => t.value === topic)?.label ?? "Khác";
export const PLAN_CHOICES = [
  { value: "FREE", label: "Mọi gói (Free)" },
  { value: "PRO", label: "Pro trở lên" },
  { value: "VIP", label: "Chỉ VIP" },
] as const;

export type SourceKind = "tts" | "audio" | "youtube";
export type Rights = "own" | "licensed" | "embed" | "reference";

export interface ShadowingSegment {
  idx?: number;
  startMs?: number;
  endMs?: number;
  text: string;
  reading?: string;
  translation?: string;
}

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

export interface LessonProgress {
  lastPositionMs: number;
  lastSegmentIdx: number;
  /** Distinct sentences practised in practice mode (NP-704). */
  completedCount?: number;
  /** Which ones — on the lesson route only. */
  segments?: { idx: number; attempts: number; practicedAt: string }[];
  updatedAt?: string;
}

/** A lesson as the learner API returns it. */
export interface LearnerLesson {
  _id: string;
  title: string;
  description?: string;
  level: string;
  tags: string[];
  source: { kind: SourceKind; assetId?: string; youtubeId?: string; attribution?: string };
  durationMs?: number;
  segmentCount: number;
  segments?: ShadowingSegment[];
  progress: LessonProgress | null;
  topic?: string;
  minPlan?: string;
  visibility?: "public" | "private";
  /** Above my plan. */
  locked?: boolean;
}

/** A lesson as the admin API returns it. */
export interface AdminLesson {
  _id: string;
  title: string;
  description?: string;
  level: string;
  tags: string[];
  source: { kind: SourceKind; assetId?: string; youtubeId?: string; rights: Rights; attribution?: string; checkedAt?: string };
  durationMs?: number;
  segmentCount: number;
  segments?: ShadowingSegment[];
  topic?: string;
  minPlan?: string;
  status: "draft" | "published";
  publishedAt?: string;
  updatedAt?: string;
}

/** `65_432` → `"1:05"`; with `ms` → `"01:05.432"`. */
export function formatClock(ms: number, withMs = false): string {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  if (!withMs) return `${m}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(total % 1000).padStart(3, "0")}`;
}

/** `"01:05.4"`, `"1:05"`, `"00:01:05,400"` → ms; `null` when unreadable. */
export function parseClock(raw: string): number | null {
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?\s*$/.exec(raw);
  if (!m) return null;
  const [, h = "0", min, sec, frac = "0"] = m;
  if (Number(sec) > 59) return null;
  return ((Number(h) * 60 + Number(min)) * 60 + Number(sec)) * 1000 + Number(frac.padEnd(3, "0"));
}

/** Read an API error body (`message` may be a string or a list) as one line per problem. */
export async function errorLines(res: Response, fallback: string): Promise<string[]> {
  const body = (await res.json().catch(() => null)) as { message?: string | string[]; error?: string } | null;
  const m = body?.message ?? body?.error;
  if (Array.isArray(m)) return m.map(String);
  return [typeof m === "string" && m ? m : fallback];
}

/** A playlist as the API lists it. */
export interface Playlist {
  _id: string;
  title: string;
  description: string;
  visibility: "public" | "private";
  /** Videos I can see in it. */
  count: number;
  /** YouTube id of the first video. */
  cover?: string;
  editable: boolean;
  /** Holds the lesson I asked about. */
  has?: boolean;
}
export interface PlaylistDetail extends Playlist {
  lessons: LearnerLesson[];
  /** I am a content admin. */
  canPublish?: boolean;
}
