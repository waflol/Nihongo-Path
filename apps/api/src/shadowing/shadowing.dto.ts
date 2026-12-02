import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { PartialType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsIn, IsInt, IsMongoId, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested, IsNumber } from "class-validator";
import { PLANS } from "../entitlements/schemas/feature-config.schema.js";
import { SHADOWING_TOPICS } from "./catalog.js";
import { TRANSLATE_BATCH } from "./translate.js";
import { LESSON_STATUSES, SHADOWING_LEVELS, SOURCE_KINDS, SOURCE_RIGHTS } from "./schemas/shadowing-lesson.schema.js";
import { MAX_MS, MAX_READING, MAX_SEGMENTS, MAX_TEXT, MAX_TRANSLATION } from "./subtitles.js";

export class SegmentDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_MS)
  startMs?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_MS)
  endMs?: number;

  @IsString()
  @MaxLength(MAX_TEXT)
  text: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_READING)
  reading?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_TRANSLATION)
  translation?: string;
}

export class SourceDto {
  @ApiProperty({ enum: SOURCE_KINDS })
  @IsIn(SOURCE_KINDS)
  kind: (typeof SOURCE_KINDS)[number];

  @IsOptional()
  @IsMongoId()
  assetId?: string;

  @IsOptional()
  @Matches(/^[\w-]{11}$/)
  youtubeId?: string;

  @ApiProperty({ enum: SOURCE_RIGHTS })
  @IsIn(SOURCE_RIGHTS)
  rights: (typeof SOURCE_RIGHTS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(300)
  attribution?: string;
}

export class LessonDto {
  @IsString()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiProperty({ enum: SHADOWING_LEVELS })
  @IsIn(SHADOWING_LEVELS)
  level: (typeof SHADOWING_LEVELS)[number];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags?: string[];

  @IsOptional()
  @IsIn(SHADOWING_TOPICS)
  topic?: (typeof SHADOWING_TOPICS)[number];

  @IsOptional()
  @IsIn(PLANS)
  minPlan?: (typeof PLANS)[number];

  @ValidateNested()
  @Type(() => SourceDto)
  source: SourceDto;

  @IsArray()
  @ArrayMaxSize(MAX_SEGMENTS)
  @ValidateNested({ each: true })
  @Type(() => SegmentDto)
  segments: SegmentDto[];
}

export class LessonUpdateDto extends PartialType(LessonDto) {}

export class AdminLessonQuery {
  @ApiPropertyOptional({ enum: LESSON_STATUSES })
  @IsOptional()
  @IsIn(LESSON_STATUSES)
  status?: (typeof LESSON_STATUSES)[number];

  @ApiPropertyOptional({ enum: SHADOWING_LEVELS })
  @IsOptional()
  @IsIn(SHADOWING_LEVELS)
  level?: (typeof SHADOWING_LEVELS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class LessonQuery {
  @IsOptional()
  @IsIn(SHADOWING_TOPICS)
  topic?: (typeof SHADOWING_TOPICS)[number];

  @ApiPropertyOptional({ enum: SHADOWING_LEVELS })
  @IsOptional()
  @IsIn(SHADOWING_LEVELS)
  level?: (typeof SHADOWING_LEVELS)[number];

  @IsOptional()
  @IsString()
  @MaxLength(40)
  tag?: string;
}

export class ProgressDto {
  @IsInt()
  @Min(0)
  @Max(MAX_MS)
  lastPositionMs: number;

  @IsInt()
  @Min(0)
  @Max(MAX_SEGMENTS - 1)
  lastSegmentIdx: number;
}

/** One practice turn: sentences `fromIdx…toIdx` (1–5 in a row). */
export class PracticeDto {
  @IsInt()
  @Min(0)
  @Max(MAX_SEGMENTS - 1)
  fromIdx: number;

  @IsInt()
  @Min(0)
  @Max(MAX_SEGMENTS - 1)
  toIdx: number;
}

export class EvaluatePracticeDto {
  @IsInt()
  @Min(0)
  @Max(MAX_SEGMENTS - 1)
  fromIdx: number;

  @IsInt()
  @Min(0)
  @Max(MAX_SEGMENTS - 1)
  toIdx: number;

  @IsString()
  @MinLength(10)
  @MaxLength(6_000_000)
  audioBase64: string;

  @IsString()
  @Matches(/^audio\/[a-z0-9.+-]+(;.*)?$/i)
  mimeType: string;
}

export class ParseSubtitlesDto {
  /** Raw SRT / VTT text (the JSON body limit is 400 KB). */
  @IsString()
  @MaxLength(300_000)
  text: string;
}

export class ReadingsDto {
  @IsArray()
  @ArrayMaxSize(MAX_SEGMENTS)
  @IsString({ each: true })
  @MaxLength(MAX_TEXT, { each: true })
  texts: string[];
}

export class WordQuery {
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  q: string;
}

export class TranslateDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(TRANSLATE_BATCH)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(MAX_TEXT, { each: true })
  texts: string[];
}

export class MyLessonDto {
  @Matches(/^[\w-]{11}$/)
  youtubeId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsIn(SHADOWING_LEVELS)
  level?: (typeof SHADOWING_LEVELS)[number];

  @IsOptional()
  @IsIn(SHADOWING_TOPICS)
  topic?: (typeof SHADOWING_TOPICS)[number];

  /** Length read by the player; required for an AI transcript. */
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(36000)
  durationSec?: number;

  /** Pasted subtitles instead of AI. */
  @IsOptional()
  @IsString()
  @MaxLength(200_000)
  transcript?: string;
}

export class TranscribeDto {
  @Matches(/^[\w-]{11}$/)
  youtubeId: string;

  @IsInt()
  @Min(0)
  @Max(36000)
  startSec: number;

  @IsInt()
  @Min(1)
  @Max(36000)
  endSec: number;
}
