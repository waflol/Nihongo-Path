import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Types, type Model } from "mongoose";
import type { AuthUser } from "../auth/auth.types.js";
import { FlashcardCourse } from "./schemas/course.schema.js";
import { FlashcardDeck } from "./schemas/deck.schema.js";

/** The id of a course owned by `ownerId`, or 404. */
export async function ownedCourseId(
  courses: Model<FlashcardCourse> | undefined,
  ownerId: string,
  id: string,
): Promise<Types.ObjectId> {
  const found = Types.ObjectId.isValid(id)
    ? await courses?.exists({ _id: id, user: new Types.ObjectId(ownerId) }).exec()
    : null;
  if (!found) throw new NotFoundException("Course not found");
  return new Types.ObjectId(id);
}

/** CRUD for the caller's own courses; another user's course is a plain 404. */
@Injectable()
export class CoursesService {
  constructor(
    @InjectModel(FlashcardCourse.name) private readonly course: Model<FlashcardCourse>,
    @InjectModel(FlashcardDeck.name) private readonly deck: Model<FlashcardDeck>,
  ) {}

  list(caller: AuthUser) {
    return this.course.find({ user: new Types.ObjectId(caller.sub) }).sort({ _id: -1 }).exec();
  }

  create(caller: AuthUser, input: { title: string; summary?: string }) {
    return this.course.create({ title: input.title, summary: input.summary, user: new Types.ObjectId(caller.sub) });
  }

  async update(caller: AuthUser, id: string, input: { title?: string; summary?: string }) {
    const _id = await ownedCourseId(this.course, caller.sub, id);
    const update: Partial<FlashcardCourse> = {};
    if (input.title !== undefined) update.title = input.title;
    if (input.summary !== undefined) update.summary = input.summary;
    return this.course.findByIdAndUpdate(_id, update, { new: true, runValidators: true }).exec();
  }

  /** Delete the course only: its decks stay and become ungrouped. */
  async remove(caller: AuthUser, id: string): Promise<void> {
    const _id = await ownedCourseId(this.course, caller.sub, id);
    await this.deck.updateMany({ course: _id }, { $unset: { course: "" } }).exec();
    await this.course.deleteOne({ _id }).exec();
  }
}
