import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  ServiceUnavailableException,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import type { Model } from "mongoose";
import type { KanjiDocument } from "../content/schemas/kanji.schema.js";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Type } from "class-transformer";
import type { Response } from "express";
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from "class-validator";
import { AiExampleService } from "../ai/ai-example.service.js";
import { ExerciseQuestionsService } from "./exercise-questions.service.js";
import { CardReportsService } from "./card-reports.service.js";
import { REPORT_KINDS, REPORT_STATUSES, type ReportKind, type ReportStatus } from "./schemas/card-report.schema.js";
import { ContentAdmin } from "../auth/decorators/roles.decorator.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { Quota } from "../entitlements/decorators.js";
import type { AuthUser } from "../auth/auth.types.js";
import { FlashcardsService } from "./flashcards.service.js";
import { CoursesService } from "./courses.service.js";
import { lookalikeMap, lookalikeWords } from "../content/kanji-lookalikes.js";
import { ReadingService } from "./reading.service.js";
import { PART_TAGS } from "../import/parts-of-speech.js";
import { ImageSuggestService } from "./image-suggest.service.js";
import {
  CreateCardDto,
  AddGrammarCardsDto,
  MoveCardDto,
  CourseDecksDto,
  CreateCourseDto,
  CreateDeckDto,
  ImageSuggestQueryDto,
  ReadingQueryDto,
  UpdateCardDto,
  UpdateCourseDto,
  UpdateDeckDto,
} from "./dto/flashcards.dto.js";

/** Query params for the card list (stable pagination is out of scope for a
 *  deck's cards — a capped `limit` suffices for the study engine). */
class ListCardsQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  limit?: number;
}

/** Query for the paged card manager list. */
class PageCardsQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number;
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() tag?: string;
  @IsOptional() @IsString() missing?: string;
  @IsOptional() @IsString() card?: string;
  @IsOptional() @IsString() review?: string;
  @IsOptional() @IsIn(PART_TAGS) pos?: string;
}

/** Which kind of warning a whole-deck re-check judges (all three when omitted). */
class RecheckQuery {
  @IsOptional() @IsIn(["hanViet", "reading", "back", "readingBack"]) field?: "hanViet" | "reading" | "back" | "readingBack";
  /** "1" / "true": judge every card again, even those whose word, reading and meaning are unchanged since the last check. */
  @IsOptional() @IsIn(["1", "true", "0", "false"]) force?: string;
  /** "1" / "true": also judge words from the learned vocabulary (a person fixed or kept them); skipped by default. */
  @IsOptional() @IsIn(["1", "true", "0", "false"]) learned?: string;
  /** Ask only this AI service (its id from the admin list); the usual priority order when omitted. */
  @IsOptional() @IsString() serviceId?: string;
  /** Cards per AI request (1–50, default 10). */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) batch?: number;
}

class RecheckBodyDto {
  /** Check only these cards (the admin's selection); the whole deck when omitted. */
  @IsOptional() @IsArray() @ArrayMaxSize(3000) @IsString({ each: true }) ids?: string[];
}

class CardFilterDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() tag?: string;
  @IsOptional() missing?: boolean;
  @IsOptional() @IsIn(PART_TAGS) pos?: string;
}

class SynonymQuizDto {
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  cardIds: string[];
}

class SaveQuestionDto {
  @IsString() cardId: string;
  @IsString() kind: string;
  @IsString() @MaxLength(400) prompt: string;
  @IsOptional() @IsString() @MaxLength(400) sub?: string;
  @IsArray() @ArrayMaxSize(4) @IsString({ each: true }) options: string[];
  @IsString() @MaxLength(400) answer: string;
  @IsOptional() @IsString() @MaxLength(400) explain?: string;
  @IsOptional() @IsString() source?: string;
}

class SaveQuestionsDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SaveQuestionDto)
  items: SaveQuestionDto[];
}

class GradeSentenceDto {
  @IsString() cardId: string;
  @IsString() @MinLength(1) @MaxLength(300) sentence: string;
}

class CardReportDto {
  @IsIn(REPORT_KINDS as unknown as string[]) kind: ReportKind;
  @IsOptional() @IsString() @MaxLength(1000) message?: string;
  @IsOptional() @IsString() @MaxLength(1000) suggestion?: string;
}

class ReportStatusDto {
  @IsIn(REPORT_STATUSES as unknown as string[]) status: ReportStatus;
}

class BulkTagsDto {
  @IsOptional() @IsArray() @IsString({ each: true }) ids?: string[];
  @IsOptional() @ValidateNested() @Type(() => CardFilterDto) filter?: CardFilterDto;
  @IsOptional() @IsArray() @IsString({ each: true }) add?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) remove?: string[];
}

class BulkResolveDto {
  @IsIn(["hanViet", "reading", "back"]) field: "hanViet" | "reading" | "back";
  @IsIn(["apply", "dismiss"]) action: "apply" | "dismiss";
  @IsOptional() @IsArray() @IsString({ each: true }) ids?: string[];
  @IsOptional() @ValidateNested() @Type(() => CardFilterDto) filter?: CardFilterDto;
}

/**
 * Personal-deck + save-a-word surface (P3-CARD-03/04).
 *
 * All routes sit behind the global `AuthGuard` (no `@IsPublic()`), so the
 * caller is always authenticated. Ownership is enforced in the service:
 * personal decks are private to their owner (T-P3-07), shared decks are
 * read-only for learners and admin-managed (T-P3-08).
 */
@ApiTags("flashcards")
@ApiBearerAuth()
@Controller("flashcards")
export class FlashcardsController {
  constructor(
    private readonly flashcards: FlashcardsService,
    private readonly reading: ReadingService,
    private readonly images: ImageSuggestService,
    private readonly ai: AiExampleService,
    private readonly questionBank: ExerciseQuestionsService,
    private readonly reports: CardReportsService,
    @InjectModel("Kanji") private readonly kanjiModel: Model<KanjiDocument>,
    private readonly courses: CoursesService,
  ) {}

  /** The kanji already created for N5–N1, cached for 10 minutes. */
  private kanjiCache: { at: number; chars: string } | null = null;
  private async levelKanji(): Promise<string> {
    if (this.kanjiCache && Date.now() - this.kanjiCache.at < 10 * 60_000) return this.kanjiCache.chars;
    const rows = await this.kanjiModel
      .find({ level: { $in: ["N5", "N4", "N3", "N2", "N1"] } }, { char: 1, rank: 1 })
      .sort({ rank: 1 })
      .lean()
      .exec();
    const chars = rows.map((r) => r.char).join("");
    this.kanjiCache = { at: Date.now(), chars };
    return chars;
  }

  // ── Card error reports (shared decks) ──────────────────────────────

  @Post("cards/:id/report")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Report an error / suggest a fix on a shared-deck card" })
  reportCard(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: CardReportDto,
  ) {
    return this.reports.create(caller, id, body);
  }

  @Get("admin/card-reports")
  @ContentAdmin()
  @ApiOperation({ summary: "List learner error reports (admin)" })
  adminListReports(@Query("status") status?: string) {
    return this.reports.adminList(status);
  }

  @Patch("admin/card-reports/:id")
  @ContentAdmin()
  @ApiOperation({ summary: "Mark a report resolved / rejected / open (admin; recorded in its history)" })
  adminSetReportStatus(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Body() body: ReportStatusDto) {
    return this.reports.adminSetStatus(caller, id, body.status);
  }

  @Get("image-suggestions")
  @ApiOperation({
    summary: "Suggest mnemonic pictures for a word (Wikimedia Commons)",
  })
  suggestImages(@Query() query: ImageSuggestQueryDto) {
    return this.images.suggest(query.q);
  }

  // ── Reading helper ──────────────────────────────────────────────────

  @Post("reading")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      "Hiragana reading + part-of-speech guess for a term (empty reading when there is no kanji)",
  })
  analyzeReading(@Body() body: ReadingQueryDto) {
    return this.reading.analyze(body.text);
  }

  // ── Decks ───────────────────────────────────────────────────────────

  @Get("example-jobs")
  @ApiOperation({ summary: "Decks of mine whose example sentences are being generated (progress popup)" })
  exampleJobs(@CurrentUser() caller: AuthUser) {
    return this.flashcards.exampleJobs(caller);
  }

  @Get("courses")
  @ApiOperation({ summary: "List my courses and the shared ones" })
  listCourses(@CurrentUser() caller: AuthUser) {
    return this.courses.list(caller.sub);
  }

  @Post("courses")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Create a course (my courses and the shared ones)" })
  createCourse(@CurrentUser() caller: AuthUser, @Body() body: CreateCourseDto) {
    return this.courses.create(caller.sub, body);
  }

  @Patch("courses/:id")
  @ApiOperation({ summary: "Edit a course (my courses and the shared ones)" })
  updateCourse(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Body() body: UpdateCourseDto) {
    return this.courses.update(caller.sub, id, body);
  }

  @Delete("courses/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a course, keeping its decks (my courses and the shared ones)" })
  deleteCourse(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    return this.courses.remove(caller.sub, id);
  }

  @Post("courses/:id/decks")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Add existing decks to a course (my courses and the shared ones)" })
  addCourseDecks(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Body() body: CourseDecksDto) {
    return this.courses.addDecks(caller.sub, id, body.deckIds);
  }

  @Delete("courses/:id/decks/:deckId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Take a deck out of a course (my courses and the shared ones)" })
  removeCourseDeck(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Param("deckId") deckId: string) {
    return this.courses.removeDeck(caller.sub, id, deckId);
  }

  @Get("admin/courses")
  @ContentAdmin()
  @ApiOperation({ summary: "List shared courses, admin" })
  adminListCourses() {
    return this.courses.list(null);
  }

  @Post("admin/courses")
  @ContentAdmin()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Create a course (shared courses, admin)" })
  adminCreateCourse(@Body() body: CreateCourseDto) {
    return this.courses.create(null, body);
  }

  @Patch("admin/courses/:id")
  @ContentAdmin()
  @ApiOperation({ summary: "Edit a course (shared courses, admin)" })
  adminUpdateCourse(@Param("id") id: string, @Body() body: UpdateCourseDto) {
    return this.courses.update(null, id, body);
  }

  @Delete("admin/courses/:id")
  @ContentAdmin()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a course, keeping its decks (shared courses, admin)" })
  adminDeleteCourse(@Param("id") id: string) {
    return this.courses.remove(null, id);
  }

  @Post("admin/courses/:id/decks")
  @ContentAdmin()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Add existing decks to a course (shared courses, admin)" })
  adminAddCourseDecks(@Param("id") id: string, @Body() body: CourseDecksDto) {
    return this.courses.addDecks(null, id, body.deckIds);
  }

  @Delete("admin/courses/:id/decks/:deckId")
  @ContentAdmin()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Take a deck out of a course (shared courses, admin)" })
  adminRemoveCourseDeck(@Param("id") id: string, @Param("deckId") deckId: string) {
    return this.courses.removeDeck(null, id, deckId);
  }

  @Get("decks")
  @ApiOperation({ summary: "List my personal decks + published shared decks" })
  listDecks(@CurrentUser() caller: AuthUser) {
    return this.flashcards.listDecks(caller);
  }

  @Get("decks/:id")
  @ApiOperation({ summary: "Read a deck I may access" })
  getDeck(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    return this.flashcards.getDeckWithCount(caller, id);
  }

  @Post("decks")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Create a personal deck (admin: `shared: true`)" })
  createDeck(@CurrentUser() caller: AuthUser, @Body() body: CreateDeckDto) {
    return this.flashcards.createDeck(caller, body);
  }

  @Patch("decks/:id")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Update my own deck" })
  updateDeck(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: UpdateDeckDto,
  ) {
    return this.flashcards.updateDeck(caller, id, body);
  }

  @Delete("decks/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete my deck (cascades its cards + my progress)",
  })
  deleteDeck(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    return this.flashcards.deleteDeck(caller, id);
  }

  // ── Cards ───────────────────────────────────────────────────────────

  @Get("decks/:id/cards")
  @ApiOperation({ summary: "List cards in a deck I may access" })
  listCards(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Query() query: ListCardsQuery,
  ) {
    return this.flashcards.listCards(caller, id, query.limit ?? 100);
  }

  @Post("decks/:id/synonym-quiz")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Synonym drill data (AI): a synonym + 3 wrong words for up to 10 cards of a deck",
  })
  async synonymQuiz(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: SynonymQuizDto,
  ) {
    const wanted = new Set(body.cardIds);
    const cards = (await this.flashcards.listCards(caller, id, 5000)).filter((c) =>
      wanted.has(String(c._id)),
    );
    const map = await this.ai.synonymQuiz(
      cards.map((c) => ({ term: c.front, reading: c.reading ?? "", meaning: c.back })),
    );
    const items = cards.flatMap((c) => {
      const q = map?.get(c.front);
      return q ? [{ cardId: String(c._id), synonym: q.synonym, wrong: q.wrong }] : [];
    });
    return { items };
  }

  @Post("decks/:id/kanji-lookalikes")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Look-alike kanji drill data (AI): similar kanji for each kanji of each card",
  })
  async kanjiLookalikes(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: SynonymQuizDto,
  ) {
    const wanted = new Set(body.cardIds);
    const cards = (await this.flashcards.listCards(caller, id, 5000)).filter((c) =>
      wanted.has(String(c._id)),
    );
    const [map, level] = await Promise.all([
      this.ai.kanjiLookalikes(
        cards.map((c) => ({ term: c.front, reading: c.reading ?? "", meaning: c.back })),
      ),
      this.levelKanji(),
    ]);
    const items = cards.flatMap((c) => {
      // Kanji the AI left out (or every kanji, when the AI failed) get their
      // look-alikes from shared elements: 意 → 億 憶 臆.
      const chars = { ...lookalikeMap(c.front, [...level]), ...(map?.get(c.front) ?? {}) };
      return Object.keys(chars).length ? [{ cardId: String(c._id), chars }] : [];
    });
    return { items };
  }

  @Post("decks/:id/kanji-distractors")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      "Trắc nghiệm hiragana → kanji: 3 wrong spellings per card, composed by the AI only from the kanji already created for N5–N1 (need not be real words)",
  })
  async kanjiDistractors(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: SynonymQuizDto,
  ) {
    const wanted = new Set(body.cardIds);
    const cards = (await this.flashcards.listCards(caller, id, 5000)).filter((c) =>
      wanted.has(String(c._id)),
    );
    const level = await this.levelKanji();
    const map = await this.ai.kanjiDistractors(
      cards.map((c) => ({ term: c.front, reading: c.reading ?? "", meaning: c.back })),
      level,
    );
    const size = (w: string) => [...w].filter((ch) => /\p{Script=Han}/u.test(ch)).length;
    const items = cards.flatMap((c) => {
      // AI spellings first (only those with the answer's kanji count), topped up
      // with look-alike-element spellings so the drill works without the AI too.
      const ai = (map?.get(c.front) ?? []).filter((w) => w !== c.front && size(w) === size(c.front));
      const wrong = [...new Set([...ai, ...lookalikeWords(c.front, lookalikeMap(c.front, [...level]), 3)])].slice(0, 3);
      return wrong.length ? [{ cardId: String(c._id), wrong }] : [];
    });
    return { items };
  }

  @Post("decks/:id/exercise-questions")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Keep generated exercise questions in the question bank (JLPT / Nattest practice later)",
  })
  saveExerciseQuestions(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: SaveQuestionsDto,
  ) {
    return this.questionBank.saveMany(caller, id, body.items);
  }

  @Post("decks/:id/grade-sentence")
  @HttpCode(HttpStatus.OK)
  @Quota("ai-sentence-grade") // P5-QUOTA: metered once a `FeatureConfig` row exists
  @ApiOperation({
    summary: "AI grades a sentence I wrote with a studied word: score, mistakes, corrected sentence, usage examples",
  })
  async gradeSentence(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: GradeSentenceDto,
  ) {
    const card = (await this.flashcards.listCards(caller, id, 5000)).find(
      (c) => String(c._id) === body.cardId,
    );
    if (!card) throw new NotFoundException("Card not found in this deck");
    const grade = await this.ai.gradeSentence({
      term: card.front,
      reading: card.reading ?? "",
      meaning: card.back,
      sentence: body.sentence.trim(),
    });
    if (!grade) throw new ServiceUnavailableException("AI chưa chấm được câu này — thử lại sau");
    return grade;
  }

  @Get("decks/:id/cards/page")
  @ApiOperation({ summary: "Paged + filtered cards of a deck, with its tag list" })
  pageCards(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Query() query: PageCardsQuery,
  ) {
    return this.flashcards.pageCards(caller, id, {
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 30,
      q: query.q,
      tag: query.tag,
      missing: query.missing === "1" || query.missing === "true",
      pos: query.pos,
      card: query.card,
      review: query.review === "hanViet" || query.review === "reading" || query.review === "back" ? query.review : query.review === "1" || query.review === "true" ? "all" : undefined,
    });
  }

  @Get("decks/:id/ai-unused")
  @ContentAdmin()
  @ApiOperation({
    summary:
      "Words with a saved AI example that is not on their (still empty) card — for the admin to review",
  })
  aiUnused(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    return this.flashcards.aiUnusedExamples(caller, id);
  }

  @Post("decks/:id/recheck")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Re-check Hán Việt, reading or meaning (`field`, all when omitted) over the whole deck → “Cần xem xét” warnings" })
  recheck(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Query() query: RecheckQuery, @Body() body: RecheckBodyDto) {
    return this.flashcards.startRecheck(caller, id, (items) => this.ai.verifyCards(items, query.serviceId || undefined), query.field ?? "all", query.force === "1" || query.force === "true", query.batch ?? 10, body?.ids, query.learned === "1" || query.learned === "true");
  }

  @Get("decks/:id/han-viet-log")
  @ApiOperation({ summary: "What the latest Hán Việt check of the deck changed (STT, word, old → new)" })
  hanVietLog(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    return this.flashcards.hanVietLog(caller, id);
  }

  @Delete("recheck-jobs/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Cancel a running whole-deck re-check" })
  cancelRecheck(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    this.flashcards.cancelRecheck(caller, id);
  }

  @Post("recheck-jobs/:id/pause")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Pause a running whole-deck re-check" })
  pauseRecheck(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    this.flashcards.pauseRecheck(caller, id, true);
  }

  @Post("recheck-jobs/:id/resume")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Resume a paused whole-deck re-check" })
  resumeRecheck(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    this.flashcards.pauseRecheck(caller, id, false);
  }

  @Get("recheck-jobs")
  @ApiOperation({ summary: "The caller's whole-deck re-check runs (progress)" })
  rechecks(@CurrentUser() caller: AuthUser) {
    return this.flashcards.listRechecks(caller);
  }

  @Post("decks/:id/cards/tags")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Add / remove tags on many cards (ids or a filter)" })
  bulkTags(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: BulkTagsDto,
  ) {
    return this.flashcards.bulkTags(caller, id, body);
  }

  @Post("decks/:id/cards/review/resolve")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Apply the suggested fix of, or dismiss, one kind of import warning on many cards (ids or a filter)" })
  bulkResolveReview(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: BulkResolveDto,
  ) {
    return this.flashcards.bulkResolveReview(caller, id, body);
  }

  @Post("cards")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Add a card to my own deck (idempotent by content)",
  })
  @ApiResponse({ status: 409, description: "An identical card exists" })
  createCard(@CurrentUser() caller: AuthUser, @Body() body: CreateCardDto) {
    return this.flashcards.createCard(caller, body);
  }

  @Patch("cards/:id")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Update a card's front/back/tags" })
  @ApiResponse({ status: 409, description: "An identical card exists" })
  updateCard(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: UpdateCardDto,
  ) {
    return this.flashcards.updateCard(caller, id, body);
  }

  @Delete("cards/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a card from my deck (+ its progress)" })
  deleteCard(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    return this.flashcards.deleteCard(caller, id);
  }

  // ── Save-a-word while learning (P3-CARD-04 / T-P3-09) ──────────────

  @Post("save-vocabulary/:id")
  @ApiOperation({
    summary:
      "Save a vocabulary entry into my deck (idempotent — returns the card)",
  })
  saveVocabulary(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
  ) {
    return this.flashcards.saveVocabulary(caller, id);
  }

  @Post("save-grammar/:id")
  @ApiOperation({
    summary: "Save a grammar point into my deck (idempotent)",
  })
  saveGrammar(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    return this.flashcards.saveGrammar(caller, id);
  }

  // ── Admin: manage shared decks (P3-UI-04) ──────────────────────────
  //
  // Shared decks are admin-authored content (T-P3-08): learners read them,
  // admins create/edit/publish them and add their cards.

  @Get("admin/decks")
  @ContentAdmin()
  @ApiOperation({
    summary: "List ALL shared decks (any status) with card counts (admin)",
  })
  adminListSharedDecks() {
    return this.flashcards.adminListSharedDecks();
  }

  @Post("admin/decks")
  @ContentAdmin()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Create a shared deck (admin)" })
  adminCreateDeck(@CurrentUser() caller: AuthUser, @Body() body: CreateDeckDto) {
    return this.flashcards.createDeck(caller, { ...body, shared: true });
  }

  @Patch("admin/decks/:id")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Update a shared deck (admin)" })
  adminUpdateDeck(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Body() body: UpdateDeckDto,
  ) {
    return this.flashcards.updateDeck(caller, id, body);
  }

  @Post("admin/decks/:id/grammar")
  @ContentAdmin()
  @ApiOperation({ summary: "Add grammar points to a shared grammar deck (admin)" })
  adminAddGrammar(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Body() body: AddGrammarCardsDto) {
    return this.flashcards.addGrammarToDeck(caller, id, body.grammarIds);
  }

  @Patch("admin/decks/:id/order")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Reorder the cards of a shared grammar deck (admin)" })
  adminReorderCards(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Body() body: MoveCardDto) {
    return this.flashcards.moveGrammarCard(caller, id, body.cardId, body.position);
  }

  @Delete("admin/decks/:id")
  @ContentAdmin()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Delete a shared deck + its cards + progress (admin)",
  })
  adminDeleteDeck(@CurrentUser() caller: AuthUser, @Param("id") id: string) {
    return this.flashcards.deleteDeck(caller, id);
  }

  @Get("decks/:id/export")
  @ApiOperation({
    summary: "Export a deck I may access as CSV (same columns as the import wizard)",
  })
  async exportDeck(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    return this.adminExportDeck(caller, id, res);
  }

  @Get("admin/decks/:id/export")
  @ContentAdmin()
  @ApiOperation({
    summary: "Export a deck as CSV (same columns as the import wizard) (admin)",
  })
  async adminExportDeck(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    const { filename, csv } = await this.flashcards.exportDeckCsv(caller, id);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    );
    return csv;
  }

  @Get("admin/decks/:id/cards")
  @ContentAdmin()
  @ApiOperation({ summary: "List cards of a shared deck (admin)" })
  adminListCards(
    @CurrentUser() caller: AuthUser,
    @Param("id") id: string,
    @Query() query: ListCardsQuery,
  ) {
    return this.flashcards.listCards(caller, id, query.limit ?? 100);
  }
}
