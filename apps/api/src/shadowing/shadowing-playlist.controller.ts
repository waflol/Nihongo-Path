import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { AuthUser } from "../auth/auth.types.js";
import { CurrentUser } from "../auth/decorators/current-user.decorator.js";
import { PlaylistDto, PlaylistListQuery, PlaylistMoveDto, PlaylistUpdateDto } from "./shadowing-playlist.dto.js";
import { ShadowingPlaylistService } from "./shadowing-playlist.service.js";

/** Playlists. Every signed-in user; the service decides who may see and change which. */
@ApiTags("shadowing")
@ApiBearerAuth()
@Controller("shadowing/playlists")
export class ShadowingPlaylistController {
  constructor(private readonly playlists: ShadowingPlaylistService) {}

  @Get()
  @ApiOperation({ summary: "My playlists and the public ones" })
  list(@CurrentUser() user: AuthUser, @Query() query: PlaylistListQuery) {
    return this.playlists.list(user, query.lessonId);
  }

  @Post()
  @ApiOperation({ summary: "Create a playlist (public: content admins only)" })
  create(@CurrentUser() user: AuthUser, @Body() body: PlaylistDto) {
    return this.playlists.create(user, body);
  }

  @Get(":id")
  @ApiOperation({ summary: "One playlist with its lessons, in order" })
  get(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.playlists.get(user, id);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Rename a playlist" })
  update(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: PlaylistUpdateDto) {
    return this.playlists.update(user, id, body);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete a playlist (its videos stay)" })
  remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return this.playlists.remove(user, id);
  }

  @Post(":id/lessons/:lessonId")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Add a lesson at the end" })
  add(@CurrentUser() user: AuthUser, @Param("id") id: string, @Param("lessonId") lessonId: string) {
    return this.playlists.addLesson(user, id, lessonId);
  }

  @Delete(":id/lessons/:lessonId")
  @ApiOperation({ summary: "Take a lesson out" })
  take(@CurrentUser() user: AuthUser, @Param("id") id: string, @Param("lessonId") lessonId: string) {
    return this.playlists.removeLesson(user, id, lessonId);
  }

  @Post(":id/lessons/:lessonId/move")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Move a lesson one place up (-1) or down (1)" })
  move(@CurrentUser() user: AuthUser, @Param("id") id: string, @Param("lessonId") lessonId: string, @Body() body: PlaylistMoveDto) {
    return this.playlists.move(user, id, lessonId, body.dir);
  }
}
