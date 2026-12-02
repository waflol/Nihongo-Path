import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post, Put, Query, Req } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { ContentAdmin } from "../auth/decorators/roles.decorator.js";
import type { AuthUser } from "../auth/auth.types.js";
import { CONTENT_ADMIN } from "../common/roles.js";
import { attachAuditNote } from "../logs/audit-note.js";
import {
  AdminLessonQuery,
  EvaluatePracticeDto,
  LessonDto,
  LessonQuery,
  LessonUpdateDto,
  ParseSubtitlesDto,
  PracticeDto,
  ProgressDto,
  ReadingsDto,
  TranslateDto,
  MyLessonDto,
  TranscribeDto,
  WordQuery,
} from "./shadowing.dto.js";
import { ShadowingMineService } from "./shadowing-mine.service.js";
import { ShadowingService } from "./shadowing.service.js";
import { WINDOW_SECONDS } from "./transcribe.js";

/**
 * Shadowing lessons (NP-703, plan-shadowing §4.2–4.3). Learner routes need a
 * signed-in user and only ever see published, non-`reference` lessons; the
 * `admin/…` routes are content-admin only (403 for a learner) and audited by
 * the global AuditInterceptor.
 */
@ApiTags("shadowing")
@ApiBearerAuth()
@Controller()
export class ShadowingController {
  constructor(
    private readonly shadowing: ShadowingService,
    private readonly mine: ShadowingMineService,
  ) {}

  // ------------------------------------------------------------ my videos

  @Get("shadowing/mine")
  @ApiOperation({ summary: "My own videos and this period's AI transcript quota" })
  myList(@CurrentUser() user: AuthUser) {
    return this.mine.list(user);
  }

  @Post("shadowing/mine")
  @ApiOperation({ summary: "Add my video: pasted subtitles, or an AI transcript (metered, at most 10 minutes)" })
  myCreate(@CurrentUser() user: AuthUser, @Body() body: MyLessonDto) {
    return this.mine.create(user, body);
  }

  @Delete("shadowing/mine/:id")
  @ApiOperation({ summary: "Delete my video" })
  myRemove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.mine.remove(user.sub, id);
  }

  // ------------------------------------------------------------ learner

  @Get("shadowing/lessons")
  @ApiOperation({ summary: "Published shadowing lessons (filter by level / tag), with my progress" })
  list(@CurrentUser() user: AuthUser, @Query() query: LessonQuery) {
    return this.shadowing.list(user.sub, query);
  }

  @Get("shadowing/recent")
  @ApiOperation({ summary: "My most recent lessons (Tiếp tục học)" })
  recent(@CurrentUser() user: AuthUser) {
    return this.shadowing.recent(user.sub);
  }

  @Get("shadowing/history")
  @ApiOperation({ summary: "My recently studied videos and practice totals" })
  history(@CurrentUser() user: AuthUser) {
    return this.shadowing.history(user.sub);
  }

  @Get("shadowing/lessons/:id")
  @ApiOperation({ summary: "One published lesson with its sentences and my progress" })
  get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.shadowing.get(user.sub, id);
  }

  @Get("shadowing/lessons/:id/chunks")
  @ApiOperation({ summary: "A lesson's sentences cut into clickable words" })
  chunks(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.shadowing.chunks(user.sub, id);
  }

  @Get("shadowing/lessons/:id/grammar/:idx")
  @ApiOperation({ summary: "Grammar of one sentence: library points and the saved AI breakdown" })
  grammar(@CurrentUser() user: AuthUser, @Param("id") id: string, @Param("idx", ParseIntPipe) idx: number) {
    // Content admins also see draft points, to check them against real sentences.
    return this.shadowing.grammar(user.sub, id, idx, CONTENT_ADMIN.includes(user.role));
  }

  @Post("shadowing/lessons/:id/grammar/:idx")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "AI breakdown of one sentence (answered once, then saved)" })
  analyse(@CurrentUser() user: AuthUser, @Param("id") id: string, @Param("idx", ParseIntPipe) idx: number) {
    return this.shadowing.analyse(user.sub, id, idx);
  }

  @Get("shadowing/word")
  @ApiOperation({ summary: "Dictionary entry for a clicked word" })
  word(@Query() query: WordQuery) {
    return this.shadowing.word(query.q);
  }

  @Put("shadowing/lessons/:id/progress")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Save where I am in a lesson" })
  saveProgress(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: ProgressDto) {
    return this.shadowing.saveProgress(user.sub, id, body);
  }

  @Post("shadowing/lessons/:id/practice")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Record one practice turn over 1–5 sentences (NP-704; no audio is sent)" })
  practice(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: PracticeDto) {
    return this.shadowing.markPracticed(user.sub, id, body);
  }

  @Post("shadowing/lessons/:id/practice/evaluate")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "AI evaluation of a learner's shadowing recording (pronunciation, pitch accent, mistakes)" })
  evaluatePractice(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: EvaluatePracticeDto) {
    return this.shadowing.evaluatePractice(user.sub, id, body);
  }

  // -------------------------------------------------------------- admin

  @Get("admin/shadowing/lessons")
  @ContentAdmin()
  @ApiOperation({ summary: "All shadowing lessons (drafts too), without sentences" })
  adminList(@Query() query: AdminLessonQuery) {
    return this.shadowing.adminList(query);
  }

  @Get("admin/shadowing/lessons/:id")
  @ContentAdmin()
  adminGet(@Param("id") id: string) {
    return this.shadowing.adminGet(id);
  }

  @Post("admin/shadowing/lessons")
  @ContentAdmin()
  @ApiOperation({ summary: "Create a draft lesson" })
  create(@CurrentUser() caller: AuthUser, @Body() body: LessonDto) {
    return this.shadowing.create(caller, body);
  }

  @Patch("admin/shadowing/lessons/:id")
  @ContentAdmin()
  @ApiOperation({ summary: "Edit a lesson (a published one must still pass the publish checks)" })
  update(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Body() body: LessonUpdateDto) {
    return this.shadowing.update(caller, id, body);
  }

  @Post("admin/shadowing/lessons/:id/publish")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  publish(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Req() req: unknown) {
    attachAuditNote(req, { before: { status: "draft" }, after: { status: "published" }, summary: "shadowing: draft → published" });
    return this.shadowing.publish(caller, id);
  }

  @Post("admin/shadowing/lessons/:id/unpublish")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  unpublish(@CurrentUser() caller: AuthUser, @Param("id") id: string, @Req() req: unknown) {
    attachAuditNote(req, { before: { status: "published" }, after: { status: "draft" }, summary: "shadowing: published → draft" });
    return this.shadowing.unpublish(caller, id);
  }

  @Delete("admin/shadowing/lessons/:id")
  @ContentAdmin()
  remove(@Param("id") id: string) {
    return this.shadowing.remove(id);
  }

  @Post("admin/shadowing/parse")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Preview an SRT / VTT file as sentences, with errors by line (saves nothing)" })
  parse(@Body() body: ParseSubtitlesDto) {
    return this.shadowing.parse(body.text);
  }

  @Get("admin/shadowing/youtube/:youtubeId")
  @ContentAdmin()
  @ApiOperation({ summary: "Title and channel of a YouTube video (oEmbed)" })
  youtubeInfo(@Param("youtubeId") youtubeId: string) {
    return this.shadowing.youtubeInfo(youtubeId);
  }

  @Post("admin/shadowing/transcribe")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "AI transcript of one window (≤ 5 minutes) of a YouTube video (saves nothing)" })
  transcribe(@Body() body: TranscribeDto) {
    if (body.endSec <= body.startSec || body.endSec - body.startSec > WINDOW_SECONDS) {
      throw new BadRequestException(`Mỗi lượt chép tối đa ${WINDOW_SECONDS / 60} phút`);
    }
    return this.mine.transcribeWindow(body.youtubeId, body.startSec, body.endSec);
  }

  @Post("admin/shadowing/translate")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Translate up to 25 sentences into Vietnamese with AI (saves nothing)" })
  translate(@Body() body: TranslateDto) {
    return this.shadowing.translate(body.texts);
  }

  @Post("admin/shadowing/readings")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Suggested hiragana for each sentence (saves nothing)" })
  readings(@Body() body: ReadingsDto) {
    return this.shadowing.readings(body.texts);
  }
}
