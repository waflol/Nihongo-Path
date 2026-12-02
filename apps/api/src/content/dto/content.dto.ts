import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { PartialType } from "@nestjs/mapped-types";
import { Type } from "class-transformer";
import { GRAMMAR_CATEGORY_KINDS } from "../schemas/grammar-category.schema.js";
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";

/**
 * Request/response DTOs for the content surface. Every field carries a
 * class-validator decorator so the global `ValidationPipe`
 * (`whitelist` + `forbidNonWhitelisted`) does not strip or reject it.
 */

// ── shared query (public reads) ───────────────────────────────────────

export class PublicContentQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  /** Level tag filter, e.g. `N5`. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  level?: string;

  /** Scope a vocabulary / grammar list to one textbook. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  textbookId?: string;

  /** Grammar textbook lesson, used together with `textbookId`. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  unitId?: string;

  /** Grammar theme id, e.g. `nguyen-nhan`. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  themeId?: string;

  /** Grammar context id, e.g. `cong-ty`. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  contextId?: string;

  /** Substring search on grammar label / meaning / pattern. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}

/** Admin lists may also narrow by publication status. */
export class AdminContentQuery extends PublicContentQuery {
  @ApiPropertyOptional({ enum: ["DRAFT", "PUBLISHED"] })
  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED"])
  status?: "DRAFT" | "PUBLISHED";
}

// ── Textbooks ─────────────────────────────────────────────────────────

export class TextbookDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  subtitle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  author?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  level?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  lang?: string;

  @ApiPropertyOptional({ enum: ["DRAFT", "PUBLISHED"] })
  @IsOptional()
  @IsString()
  status?: string;
}

// ── Units ─────────────────────────────────────────────────────────────

export class UnitDto {
  @ApiProperty()
  @IsString()
  textbookId: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  summary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  lang?: string;

  @ApiPropertyOptional({ enum: ["DRAFT", "PUBLISHED"] })
  @IsOptional()
  @IsString()
  status?: string;
}

// ── Vocabulary ────────────────────────────────────────────────────────

export class VocabularyDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  term: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reading?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  meaning: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  pos?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  example?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  exampleTranslation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  textbooks?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  units?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  lang?: string;

  @ApiPropertyOptional({ enum: ["DRAFT", "PUBLISHED"] })
  @IsOptional()
  @IsString()
  status?: string;
}

// ── Grammar points ────────────────────────────────────────────────────

export class GrammarExampleDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  sentence: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  translation: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

// ── Partial update DTOs (PATCH) ───────────────────────────────────────
//
// PATCH is a *partial* update: the caller sends only the fields they want
// to change. `PartialType` relaxes every rule on the create DTO (incl. the
// required `title` / `term` / `label` / `textbookId`), so a minimal body
// like `{ status: "PUBLISHED" }` validates. The service already applies
// updates with `findByIdAndUpdate` — it only writes the keys present.

export class TextbookUpdateDto extends PartialType(TextbookDto) {}
export class UnitUpdateDto extends PartialType(UnitDto) {}
export class VocabularyUpdateDto extends PartialType(VocabularyDto) {}

export class GrammarSenseDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  no: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  explanation?: string;

  @ApiProperty({ type: () => [GrammarExampleDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => GrammarExampleDto)
  examples: GrammarExampleDto[];
}

export class GrammarTextbookRefDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  textbookId: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  unitId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;
}

export class GrammarCompareDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  grammarId?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  label: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class GrammarPointDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  label: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  meaning: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  structure?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  usage?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GrammarExampleDto)
  examples?: GrammarExampleDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  pattern?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  coreExplanation?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  forms?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(4000, { each: true })
  explanations?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(2000, { each: true })
  notes?: string[];

  @ApiPropertyOptional({ type: () => [GrammarSenseDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => GrammarSenseDto)
  senses?: GrammarSenseDto[];

  @ApiPropertyOptional({ type: () => [GrammarCompareDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => GrammarCompareDto)
  compareWith?: GrammarCompareDto[];

  @ApiPropertyOptional({ type: () => [GrammarTextbookRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => GrammarTextbookRefDto)
  textbookRefs?: GrammarTextbookRefDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  themeIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  contextIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  groupNo?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  groupJa?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  groupVi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  level?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  textbooks?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  lang?: string;

  @ApiPropertyOptional({ enum: ["DRAFT", "PUBLISHED"] })
  @IsOptional()
  @IsString()
  status?: string;
}

export class GrammarPointUpdateDto extends PartialType(GrammarPointDto) {}

export class GrammarCategoryDto {
  @ApiProperty({ enum: GRAMMAR_CATEGORY_KINDS })
  @IsIn(GRAMMAR_CATEGORY_KINDS)
  kind: (typeof GRAMMAR_CATEGORY_KINDS)[number];

  @ApiProperty({ description: "Vietnamese name" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  vi: string;

  @ApiPropertyOptional({ description: "Japanese name" })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ja?: string;
}

export class GrammarCategoryUpdateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  vi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ja?: string;
}

export class GrammarGroupDto {
  @ApiProperty({ example: "N5" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  level: string;

  @ApiProperty({ description: "Vietnamese name" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  vi: string;

  @ApiPropertyOptional({ description: "Japanese name" })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ja?: string;
}

export class GrammarGroupUpdateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  vi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ja?: string;
}
