/** How the video library is sorted and who may open what. Pure, tested without a database. */
import { PLANS, type Plan } from "../entitlements/schemas/feature-config.schema.js";

export const SHADOWING_TOPICS = ["daily", "conversation", "work", "travel", "culture", "food", "news", "jlpt", "entertainment", "other"] as const;
export type ShadowingTopic = (typeof SHADOWING_TOPICS)[number];

export const VISIBILITIES = ["public", "private"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

const rank = (plan: string) => Math.max(0, PLANS.indexOf(plan as Plan));

/** Whether a lesson reserved for `minPlan` (missing = everyone) opens for `plan`. */
export function planAllows(plan: string, minPlan: string | undefined | null): boolean {
  return rank(plan) >= rank(minPlan ?? "FREE");
}

/** Published lessons of the shared library (older documents have no `visibility`). */
export const PUBLIC_LESSONS = { status: "published", "source.rights": { $ne: "reference" }, visibility: { $ne: "private" } } as const;
