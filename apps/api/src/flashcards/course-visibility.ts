import type { Model, Types } from "mongoose";

/**
 * A draft shared deck is not listed on its own, but a learner can open and study it through a
 * published shared course ("giáo trình chung") that contains it.
 * Reads the course model off the deck model's connection, so callers need no extra injection.
 */
const PUBLISHED_COURSE = { user: null, status: "PUBLISHED" };

function courseModel(deck: Model<any>): Model<any> | undefined {
  return deck.db?.models?.FlashcardCourse as Model<any> | undefined;
}

/** Ids of every deck listed in a published shared course. */
export async function publishedCourseDeckIds(deck: Model<any>): Promise<Types.ObjectId[]> {
  const course = courseModel(deck);
  if (!course) return [];
  return (await course.distinct("decks", PUBLISHED_COURSE).exec()) as Types.ObjectId[];
}

/** Whether this deck is listed in a published shared course. */
export async function inPublishedCourse(deck: Model<any>, deckId: Types.ObjectId): Promise<boolean> {
  const course = courseModel(deck);
  if (!course) return false;
  return Boolean(await course.exists({ ...PUBLISHED_COURSE, decks: deckId }).exec());
}

/**
 * The decks a learner studies when picking a whole course, in course order: their own course, or a
 * published shared one (whose draft decks count, see above). `null` when the course is not theirs to read.
 */
export async function courseStudyDeckIds(
  deck: Model<any>,
  courseId: string,
  userId: Types.ObjectId,
): Promise<Types.ObjectId[] | null> {
  const course = courseModel(deck);
  if (!course || !/^[0-9a-f]{24}$/i.test(courseId)) return null;
  const doc = (await course
    .findOne({ _id: courseId, $or: [{ user: userId }, PUBLISHED_COURSE] }, { decks: 1, user: 1 })
    .lean()
    .exec()) as { decks?: Types.ObjectId[]; user?: Types.ObjectId | null } | null;
  if (!doc) return null;
  const ids = doc.decks ?? [];
  // In a learner's own course only decks they could open anyway count.
  const readable = doc.user
    ? { $or: [{ user: userId }, { shared: true, status: "PUBLISHED" }] }
    : { $or: [{ user: userId }, { shared: true }] };
  const ok = new Set(
    ((await deck.find({ _id: { $in: ids }, ...readable }, { _id: 1 }).lean().exec()) as { _id: Types.ObjectId }[]).map((d) =>
      String(d._id),
    ),
  );
  return ids.filter((id) => ok.has(String(id)));
}
