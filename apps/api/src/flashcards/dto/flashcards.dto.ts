import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  Min,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Matches,
  ArrayMaxSize,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { PARTS_OF_SPEECH, type PartOfSpeech } from "./../reading.service.js";
import { PART_TAGS, type PartTag } from "../../import/parts-of-speech.js";
import { DECK_STATUSES, type DeckStatus } from "../schemas/deck.schema.js";

export class ReadingQueryDto {
  @ApiProperty({ description: "Japanese term to read" })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  text: string;
}

export class ImageSuggestQueryDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  q: string;
}

export class CardExampleDto {
  @ApiProperty({ description: "Example sentence (Japanese)" })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  sentence: string;

  @ApiPropertyOptional({ description: "Translation of the example" })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  translation?: string;
}

/**
 * Request DTOs for the flashcard surface. Every field carries a
 * class-validator decorator so the global `ValidationPipe`
 * (`whitelist` + `forbidNonWhitelisted`) accepts them verbatim.
 */

export class CreateCourseDto {
  @ApiPropertyOptional({ enum: ["vocab", "grammar"] })
  @IsOptional()
  @IsIn(["vocab", "grammar"])
  pillar?: "vocab" | "grammar";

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
  @IsString()
  @MaxLength(20)
  level?: string;
}

export class UpdateCourseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  summary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  level?: string;

  @ApiPropertyOptional({ enum: ["DRAFT", "PUBLISHED"], description: "Shared courses only" })
  @IsOptional()
  @IsIn(["DRAFT", "PUBLISHED"])
  status?: "DRAFT" | "PUBLISHED";
}

export class CourseDecksDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  deckIds: string[];
}

export class AddGrammarCardsDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  grammarIds: string[];
}

export class MoveCardDto {
  @ApiProperty()
  @IsString()
  cardId: string;

  @ApiProperty({ description: "New 1-based position in the deck" })
  @IsInt()
  @Min(1)
  position: number;
}

export class CreateDeckDto {
  /** Admin only: make a shared grammar deck instead of a vocabulary one. */
  @ApiPropertyOptional({ enum: ["vocab", "grammar"] })
  @IsOptional()
  @IsIn(["vocab", "grammar"])
  pillar?: "vocab" | "grammar";

  /** Personal decks only: a course of mine to list the new deck in. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  courseId?: string;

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
  @IsString()
  @MaxLength(20)
  level?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  lang?: string;

  @ApiPropertyOptional({ enum: DECK_STATUSES })
  @IsOptional()
  @IsIn([...DECK_STATUSES])
  status?: DeckStatus;

  /** Admin-only: seed a shared deck. Omitted → personal deck. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  shared?: boolean;
}

export class UpdateDeckDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  summary?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  level?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  lang?: string;

  @ApiPropertyOptional({ enum: DECK_STATUSES })
  @IsOptional()
  @IsIn([...DECK_STATUSES])
  status?: DeckStatus;
}

export class CreateCardDto {
  @ApiProperty({ description: "Owning personal deck id" })
  @IsString()
  @MinLength(1)
  @MaxLength(24)
  deckId: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  front: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  back: string;

  @ApiPropertyOptional({
    description: "Mnemonic image: data:image/(jpeg|png|webp) URL or a Wikimedia https URL",
  })
  @IsOptional()
  @IsString()
  @MaxLength(250000)
  @Matches(/^(|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|https:\/\/(upload|thumb)\.wikimedia\.org\/\S+)$/, {
    message: "image must be a small uploaded image or a Wikimedia image URL",
  })
  image?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  imageCredit?: string;

  @ApiPropertyOptional({ description: "Hiragana reading (empty for kana-only words)" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reading?: string;

  @ApiPropertyOptional({ enum: PARTS_OF_SPEECH })
  @IsOptional()
  @IsIn([...PARTS_OF_SPEECH, ""])
  partOfSpeech?: PartOfSpeech | "";

  @ApiPropertyOptional({ description: "All parts of speech, first = primary; `noun-suru` = noun that takes する" })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsIn(PART_TAGS, { each: true })
  partsOfSpeech?: PartTag[];

  @ApiPropertyOptional({ description: "Ghi chú / từ đồng nghĩa" })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;

  @ApiPropertyOptional({ type: [CardExampleDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CardExampleDto)
  examples?: CardExampleDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  /** `manual` (default) or `saved` — `import` is only set by the import path. */
  @ApiPropertyOptional({ enum: ["manual", "saved"] })
  @IsOptional()
  @IsIn(["manual", "saved"])
  origin?: "manual" | "saved";
}

/** Partial card update (PATCH). At least one face field expected. */
export class UpdateCardDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  front?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  back?: string;

  @ApiPropertyOptional({
    description: "Mnemonic image: data:image/(jpeg|png|webp) URL or a Wikimedia https URL",
  })
  @IsOptional()
  @IsString()
  @MaxLength(250000)
  @Matches(/^(|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|https:\/\/(upload|thumb)\.wikimedia\.org\/\S+)$/, {
    message: "image must be a small uploaded image or a Wikimedia image URL",
  })
  image?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  imageCredit?: string;

  @ApiPropertyOptional({ description: "Hiragana reading (empty for kana-only words)" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reading?: string;

  @ApiPropertyOptional({ description: "true = clear the import review warnings of this card" })
  @IsOptional()
  @IsBoolean()
  reviewed?: boolean;

  @ApiPropertyOptional({ description: "Âm Hán Việt (e.g. applying a suggested fix)" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  hanViet?: string;

  @ApiPropertyOptional({ enum: ["hanViet", "reading", "back"], description: "Close the import warnings about this field" })
  @IsOptional()
  @IsIn(["hanViet", "reading", "back"])
  resolve?: "hanViet" | "reading" | "back";

  @ApiPropertyOptional({ description: "true = every reading on the card is confirmed (kept with the card's meaning), so later checks accept them" })
  @IsOptional()
  @IsBoolean()
  learnReading?: boolean;

  @ApiPropertyOptional({ enum: PARTS_OF_SPEECH })
  @IsOptional()
  @IsIn([...PARTS_OF_SPEECH, ""])
  partOfSpeech?: PartOfSpeech | "";

  @ApiPropertyOptional({ description: "All parts of speech, first = primary; `noun-suru` = noun that takes する" })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsIn(PART_TAGS, { each: true })
  partsOfSpeech?: PartTag[];

  @ApiPropertyOptional({ description: "Ghi chú / từ đồng nghĩa" })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;

  @ApiPropertyOptional({ type: [CardExampleDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CardExampleDto)
  examples?: CardExampleDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
