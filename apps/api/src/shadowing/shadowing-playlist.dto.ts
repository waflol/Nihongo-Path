import { IsBoolean, IsIn, IsMongoId, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator";

export class PlaylistDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  /** Content admins only: visible to everyone. */
  @IsOptional()
  @IsBoolean()
  public?: boolean;

  /** Put this lesson in right away. */
  @IsOptional()
  @IsMongoId()
  lessonId?: string;
}

export class PlaylistUpdateDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  /** Content admins only: show it to the community, or take it back. */
  @IsOptional()
  @IsBoolean()
  public?: boolean;
}

export class PlaylistMoveDto {
  @IsIn([-1, 1])
  dir: -1 | 1;
}

export class PlaylistListQuery {
  @IsOptional()
  @IsMongoId()
  lessonId?: string;
}
