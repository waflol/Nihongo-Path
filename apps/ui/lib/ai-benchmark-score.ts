/**
 * Shared names of the per-service AI tasks (mirrors the server's `BenchTask`)
 * and the accuracy bar a service must reach. Scores come from the evaluation
 * benchmark (`/admin/ai-eval`).
 */

/** Below this accuracy a service is not used where a good score is required (playground grammar). Same as the server. */
export const MIN_ACCURACY = 75;

/** The jobs scored separately; each has its own priority order. */
export type BenchTask = "translate" | "write" | "grammar" | "pronounce" | "verify";
/** Every job with its own priority order: the scored ones plus PDF reading (set by hand only). */
export type OrderTask = BenchTask | "ocr-exam" | "ocr-vocab" | "exam-suggest" | "exam-explain" | "shadowing-eval";
export const TASK_LABELS: Record<OrderTask, string> = { "ocr-exam": "Đọc PDF đề thi", "ocr-vocab": "Đọc PDF từ vựng", "exam-suggest": "Gợi ý đáp án đề thi", "exam-explain": "Giải thích đáp án đề thi", "shadowing-eval": "Đánh giá shadowing", translate: "Dịch", write: "Đặt câu", grammar: "Phân tích ngữ pháp", pronounce: "Kiểm tra từ vựng", verify: "Kiểm tra từ vựng" };
