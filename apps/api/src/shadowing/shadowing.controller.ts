import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query, Req } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { ContentAdmin } from "../auth/decorators/roles.decorator.js";
import type { AuthUser } from "../auth/auth.types.js";
import { attachAuditNote } from "../logs/audit-note.js";
import {
  AdminLessonQuery,
  LessonDto,
  LessonQuery,
  LessonUpdateDto,
  ParseSubtitlesDto,
  PracticeDto,
  ProgressDto,
  ReadingsDto,
} from "./shadowing.dto.js";
import { ShadowingService } from "./shadowing.service.js";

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
  constructor(private readonly shadowing: ShadowingService) {}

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

  @Get("shadowing/lessons/:id")
  @ApiOperation({ summary: "One published lesson with its sentences and my progress" })
  get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.shadowing.get(user.sub, id);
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

  @Post("admin/shadowing/readings")
  @ContentAdmin()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Suggested hiragana for each sentence (saves nothing)" })
  readings(@Body() body: ReadingsDto) {
    return this.shadowing.readings(body.texts);
  }
}
