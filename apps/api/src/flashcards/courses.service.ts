import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Types, type Model } from "mongoose";
import { FlashcardCourse } from "./schemas/course.schema.js";
import { FlashcardDeck } from "./schemas/deck.schema.js";

/** Whose courses a call acts on: a user id, or `null` for the shared (admin) ones. */
export type CourseOwner = string | null;

export interface CourseInput {
  title?: string;
  summary?: string;
  level?: string;
  /** Set once, on create. */
  pillar?: "vocab" | "grammar";
  /** Shared courses only. */
  status?: "DRAFT" | "PUBLISHED";
}

const ownerFilter = (owner: CourseOwner) => ({ user: owner ? new Types.ObjectId(owner) : null });

/** The id of a course belonging to `owner`, or 404. */
export async function ownedCourseId(
  courses: Model<FlashcardCourse> | undefined,
  owner: CourseOwner,
  id: string,
): Promise<Types.ObjectId> {
  const found = Types.ObjectId.isValid(id)
    ? await courses?.exists({ _id: id, ...ownerFilter(owner) }).exec()
    : null;
  if (!found) throw new NotFoundException("Course not found");
  return new Types.ObjectId(id);
}

/** Course CRUD; a course outside the caller's scope is a plain 404. */
@Injectable()
export class CoursesService {
  constructor(
    @InjectModel(FlashcardCourse.name) private readonly course: Model<FlashcardCourse>,
    @InjectModel(FlashcardDeck.name) private readonly deck: Model<FlashcardDeck>,
  ) {}

  /** A learner sees their own courses and the shared ones; admin (`null`) only shared. */
  list(owner: CourseOwner) {
    const filter = owner
      ? { $or: [ownerFilter(owner), { ...ownerFilter(null), status: { $ne: "DRAFT" } }] }
      : ownerFilter(null);
    return this.course.find(filter).sort({ _id: -1 }).exec();
  }

  create(owner: CourseOwner, input: CourseInput) {
    return this.course.create({
      title: input.title,
      summary: input.summary,
      level: input.level,
      pillar: !owner && input.pillar === "grammar" ? "grammar" : "vocab",
      status: owner ? "PUBLISHED" : "DRAFT",
      ...ownerFilter(owner),
    });
  }

  async update(owner: CourseOwner, id: string, input: CourseInput) {
    const _id = await ownedCourseId(this.course, owner, id);
    const update: Partial<FlashcardCourse> = {};
    if (input.title !== undefined) update.title = input.title;
    if (input.summary !== undefined) update.summary = input.summary;
    if (input.level !== undefined) update.level = input.level;
    if (!owner && input.status !== undefined) update.status = input.status;
    return this.course.findByIdAndUpdate(_id, update, { new: true, runValidators: true }).exec();
  }

  /** Delete the course only: its decks stay. */
  async remove(owner: CourseOwner, id: string): Promise<void> {
    const _id = await ownedCourseId(this.course, owner, id);
    await this.course.deleteOne({ _id }).exec();
  }

  /**
   * Put existing decks in a course: published shared decks, plus (personal
   * course) the owner's own. A shared course never takes a personal deck, but
   * may hold a draft shared deck the admin is still preparing.
   */
  async addDecks(owner: CourseOwner, id: string, deckIds: string[]): Promise<void> {
    const _id = await ownedCourseId(this.course, owner, id);
    const ids = [...new Set(deckIds)].filter((d) => Types.ObjectId.isValid(d));
    const allowed = owner
      ? { $or: [{ shared: true, status: "PUBLISHED" }, { shared: false, ...ownerFilter(owner) }] }
      : { shared: true };
    const target = await this.course.findById(_id, { pillar: 1 }).exec();
    // Legacy decks have no pillar and count as vocabulary.
    const sameKind = { pillar: target?.pillar === "grammar" ? "grammar" : { $nin: ["grammar", "kanji"] } };
    const found = await this.deck.find({ _id: { $in: ids }, ...allowed, ...sameKind }, { _id: 1 }).exec();
    if (found.length === 0 || found.length !== ids.length) throw new NotFoundException("Deck not found");
    await this.course.updateOne({ _id }, { $addToSet: { decks: { $each: found.map((d) => d._id) } } }).exec();
  }

  async removeDeck(owner: CourseOwner, id: string, deckId: string): Promise<void> {
    const _id = await ownedCourseId(this.course, owner, id);
    if (!Types.ObjectId.isValid(deckId)) throw new NotFoundException("Deck not found");
    await this.course.updateOne({ _id }, { $pull: { decks: new Types.ObjectId(deckId) } }).exec();
  }
}
