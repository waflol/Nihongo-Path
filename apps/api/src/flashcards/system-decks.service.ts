import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { isValidObjectId, type Model, type Types } from "mongoose";
import { FlashcardDeck, type FlashcardDeckDocument } from "./schemas/deck.schema.js";
import { Flashcard, type FlashcardDocument } from "./schemas/card.schema.js";
import { GrammarPoint, type GrammarPointDocument } from "../content/schemas/grammar-point.schema.js";
import { Kanji, type KanjiDocument } from "../content/schemas/kanji.schema.js";
import { Textbook, type TextbookDocument } from "../content/schemas/textbook.schema.js";
import { GrammarCategory, type GrammarCategoryDocument } from "../content/schemas/grammar-category.schema.js";
import { Unit, type UnitDocument } from "../content/schemas/unit.schema.js";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;

/**
 * Idempotently provisions and syncs the 10 default system decks:
 * - `Ngữ pháp N5`..`Ngữ pháp N1` (`systemKey: "grammar:N5"`..`"grammar:N1"`, `pillar: "grammar"`)
 * - `Kanji N5`..`Kanji N1` (`systemKey: "kanji:N5"`..`"kanji:N1"`, `pillar: "kanji"`)
 *
 * Updating a card preserves its existing `_id` so learner `UserCardProgress` is
 * never lost. Cards are matched by the content entry they wrap (`kanji` /
 * `grammar`), not by `dedupeKey`: the startup re-key in `FlashcardsService`
 * rewrites that key.
 */
@Injectable()
export class SystemDecksService implements OnModuleInit {
  private readonly logger = new Logger(SystemDecksService.name);

  constructor(
    @InjectModel(FlashcardDeck.name)
    private readonly deckModel: Model<FlashcardDeckDocument>,
    @InjectModel(Flashcard.name)
    private readonly cardModel: Model<FlashcardDocument>,
    @InjectModel(GrammarPoint.name)
    private readonly grammarModel: Model<GrammarPointDocument>,
    @InjectModel(Kanji.name)
    private readonly kanjiModel: Model<KanjiDocument>,
    @InjectModel(Textbook.name)
    private readonly textbookModel: Model<TextbookDocument>,
    @InjectModel(Unit.name)
    private readonly unitModel: Model<UnitDocument>,
    @InjectModel(GrammarCategory.name)
    private readonly categoryModel: Model<GrammarCategoryDocument>,
  ) {}

  onModuleInit(): void {
    // Run asynchronously so startup is never blocked; log errors without crashing.
    void this.syncAll().catch((err) => {
      this.logger.warn(`System decks sync failed on startup: ${err instanceof Error ? err.message : String(err)}`);
    });
  }

  async syncAll(): Promise<{ grammarCards: number; kanjiCards: number }> {
    const [grammarCards, kanjiCards] = await Promise.all([
      this.syncGrammarDecks().then(async (n) => n + (await this.syncGrammarBookDecks()) + (await this.syncGrammarThemeDecks())),
      this.syncKanjiDecks(),
    ]);
    return { grammarCards, kanjiCards };
  }

  private async ensureSystemDeck(opts: {
    systemKey: string;
    title: string;
    summary: string;
    level: string;
    pillar: "grammar" | "kanji";
    category: string;
    /** Descriptive fields are written once, so an admin's edits survive the next sync. */
    keepEdits?: boolean;
  }): Promise<Types.ObjectId> {
    const described = {
      title: opts.title,
      summary: opts.summary,
      level: opts.level,
      pillar: opts.pillar,
      category: opts.category,
    };
    const deck = await this.deckModel
      .findOneAndUpdate(
        { systemKey: opts.systemKey },
        {
          $setOnInsert: {
            systemKey: opts.systemKey,
            user: null,
            shared: true,
            status: "PUBLISHED",
            lang: "vi",
            ...(opts.keepEdits ? described : {}),
          },
          ...(opts.keepEdits ? {} : { $set: described }),
        },
        { upsert: true, new: true },
      )
      .lean();
    return deck._id;
  }

  /**
   * Where each entry's card upsert should land: the oldest card the deck already
   * has for it, else a new card keyed `<field>:<entryId>`.
   */
  private async cardMatcher(deckId: Types.ObjectId, field: "grammar" | "kanji") {
    const cards = await this.cardModel
      .find({ deck: deckId }, { [field]: 1 })
      .sort({ _id: 1 })
      .lean();
    const existing = new Map<string, Types.ObjectId>();
    for (const c of cards) {
      const entry = c[field] ? String(c[field]) : "";
      if (entry && !existing.has(entry)) existing.set(entry, c._id);
    }
    return (entryId: unknown) => {
      const dedupeKey = `${field}:${String(entryId)}`;
      const _id = existing.get(String(entryId));
      return {
        filter: _id ? { _id } : { deck: deckId, dedupeKey },
        insertKey: { dedupeKey },
      };
    };
  }

  /** Grammar card for a point, shared by the level decks and the textbook decks. */
  private grammarCardOp(
    gp: Record<string, unknown> & { _id: Types.ObjectId; label: string },
    deckId: Types.ObjectId,
    order: number,
    tags: string[],
    match: (entryId: unknown) => { filter: Record<string, unknown>; insertKey: { dedupeKey: string } },
  ) {
    const { filter, insertKey } = match(gp._id);
    const meaning = (gp.summary as string) || (gp.meaning as string) || gp.label;
    const examples = Array.isArray(gp.examples) ? (gp.examples as Array<{ sentence: string; translation?: string }>) : [];
    const firstExample = examples[0];
    return {
      updateOne: {
        filter,
        update: {
          $setOnInsert: { deck: deckId, ...insertKey, kind: "GRAMMAR" as const, origin: "import" as const },
          $set: {
            grammar: gp._id,
            front: gp.label,
            back: meaning,
            order,
            tags,
            examples: firstExample ? [{ sentence: firstExample.sentence, translation: firstExample.translation ?? "" }] : [],
          },
        },
        upsert: true,
      },
    };
  }

  /**
   * One deck per textbook lesson that has published grammar points, grouped under
   * the textbook's title (`systemKey: "book:gp:<textbookId>:<unitId>"`).
   */
  async syncGrammarBookDecks(): Promise<number> {
    const points = await this.grammarModel
      .find({ status: "PUBLISHED", "textbookRefs.0": { $exists: true } })
      .sort({ sortOrder: 1, _id: 1 })
      .lean();
    const byUnit = new Map<string, { textbookId: string; unitId: string; list: { gp: (typeof points)[number]; order: number }[] }>();
    for (const gp of points) {
      for (const ref of gp.textbookRefs ?? []) {
        if (!isValidObjectId(ref.textbookId) || !isValidObjectId(ref.unitId)) continue;
        const key = `${ref.textbookId}:${ref.unitId}`;
        const group = byUnit.get(key) ?? { textbookId: ref.textbookId, unitId: ref.unitId, list: [] };
        group.list.push({ gp, order: ref.order ?? 0 });
        byUnit.set(key, group);
      }
    }
    if (byUnit.size === 0) return 0;
    const groups = [...byUnit.values()];
    const [textbooks, units] = await Promise.all([
      this.textbookModel.find({ _id: { $in: [...new Set(groups.map((g) => g.textbookId))] } }).lean(),
      this.unitModel.find({ _id: { $in: groups.map((g) => g.unitId) } }).lean(),
    ]);
    const bookById = new Map(textbooks.map((t) => [String(t._id), t]));
    const unitById = new Map(units.map((u) => [String(u._id), u]));

    let total = 0;
    for (const g of groups) {
      const book = bookById.get(g.textbookId);
      const unit = unitById.get(g.unitId);
      if (!book || !unit) continue;
      const deckId = await this.ensureSystemDeck({
        systemKey: `book:gp:${g.textbookId}:${g.unitId}`,
        title: `${book.title} · ${unit.title} · Ngữ pháp`,
        summary: `Mẫu ngữ pháp của ${unit.title} trong giáo trình ${book.title}.`,
        level: book.level ?? "",
        pillar: "grammar",
        category: book.title,
        keepEdits: true,
      });
      const match = await this.cardMatcher(deckId, "grammar");
      const sorted = [...g.list].sort((a, b) => a.order - b.order);
      const ops = sorted.map(({ gp }, idx) =>
        this.grammarCardOp(gp as never, deckId, idx + 1, book.level ? [book.level] : [], match),
      );
      await this.cardModel.bulkWrite(ops, { ordered: false });
      total += ops.length;
    }
    return total;
  }

  /**
   * One deck per grammar theme (`systemKey: "theme:gp:<slug>"`), following the
   * themes managed in the admin: renaming a theme renames its deck, and a deck
   * whose theme was deleted (or has no published point left) is removed.
   */
  /**
   * After a grammar point is edited, refresh every card made from it, in every deck (system, shared,
   * personal): front = label, back = summary / meaning, first example.
   */
  async syncGrammarCards(gp: { _id: Types.ObjectId; label: string; summary?: string; meaning?: string; examples?: { sentence: string; translation?: string }[] }): Promise<number> {
    const first = gp.examples?.[0];
    const res = await this.cardModel
      .updateMany(
        { grammar: gp._id },
        {
          $set: {
            front: gp.label,
            back: gp.summary || gp.meaning || gp.label,
            examples: first ? [{ sentence: first.sentence, translation: first.translation ?? "" }] : [],
          },
        },
      )
      .exec();
    return res.modifiedCount;
  }

  async syncGrammarThemeDecks(): Promise<number> {
    const [themes, points] = await Promise.all([
      this.categoryModel.find({ kind: "theme" }).sort({ order: 1, _id: 1 }).lean(),
      this.grammarModel
        .find({ status: "PUBLISHED", "themeIds.0": { $exists: true } })
        .sort({ level: -1, sortOrder: 1, _id: 1 })
        .lean(),
    ]);
    const category = "Chủ đề ngữ pháp";
    const keep = new Set<string>();
    let total = 0;
    for (const theme of themes) {
      const list = points.filter((gp) => gp.themeIds?.includes(theme.slug));
      if (list.length === 0) continue;
      const systemKey = `theme:gp:${theme.slug}`;
      keep.add(systemKey);
      const deckId = await this.ensureSystemDeck({
        systemKey,
        title: `${category} · ${theme.vi}`,
        summary: `Mẫu ngữ pháp thuộc chủ đề ${theme.vi}, mọi cấp độ.`,
        level: "",
        pillar: "grammar",
        category,
      });
      const match = await this.cardMatcher(deckId, "grammar");
      const ops = list.map((gp, idx) => this.grammarCardOp(gp as never, deckId, idx + 1, gp.level ? [gp.level] : [], match));
      await this.cardModel.bulkWrite(ops, { ordered: false });
      total += ops.length;
    }
    const stale = await this.deckModel
      .find({ systemKey: { $regex: "^theme:gp:", $nin: [...keep] } })
      .select("_id")
      .lean();
    if (stale.length) {
      const ids = stale.map((d) => d._id);
      await this.cardModel.deleteMany({ deck: { $in: ids } }).exec();
      await this.deckModel.deleteMany({ _id: { $in: ids } }).exec();
    }
    return total;
  }

  async syncGrammarDecks(): Promise<number> {
    let total = 0;
    for (const level of LEVELS) {
      const deckId = await this.ensureSystemDeck({
        systemKey: `grammar:${level}`,
        title: `Ngữ pháp ${level}`,
        summary: `Bộ thẻ mặc định toàn bộ mẫu ngữ pháp ${level} đã xuất bản.`,
        level,
        pillar: "grammar",
        category: "Ngữ pháp",
      });

      const points = await this.grammarModel
        .find({ status: "PUBLISHED", level })
        .sort({ sortOrder: 1, _id: 1 })
        .lean();

      if (points.length === 0) continue;

      const match = await this.cardMatcher(deckId, "grammar");
      const ops = points.map((gp, idx) => this.grammarCardOp(gp as never, deckId, idx + 1, [level], match));

      await this.cardModel.bulkWrite(ops, { ordered: false });
      total += ops.length;
    }
    return total;
  }

  async syncKanjiDecks(): Promise<number> {
    let total = 0;
    for (const level of LEVELS) {
      const deckId = await this.ensureSystemDeck({
        systemKey: `kanji:${level}`,
        title: `Kanji ${level}`,
        summary: `Bộ thẻ mặc định toàn bộ chữ Kanji ${level} đã xuất bản.`,
        level,
        pillar: "kanji",
        category: "Kanji",
      });

      const kanjis = await this.kanjiModel
        .find({ status: "PUBLISHED", level })
        .sort({ rank: 1, _id: 1 })
        .lean();

      if (kanjis.length === 0) continue;

      const match = await this.cardMatcher(deckId, "kanji");
      const ops = kanjis.map((k, idx) => {
        const { filter, insertKey } = match(k._id);
        const meanings = Array.isArray(k.meanings) && k.meanings.length > 0 ? k.meanings.join(", ") : "";
        const backParts = [k.hanViet ? `[${k.hanViet}]` : "", meanings].filter(Boolean);
        const readingParts = [
          ...(Array.isArray(k.onyomi) ? k.onyomi.slice(0, 2) : []),
          ...(Array.isArray(k.kunyomi) ? k.kunyomi.slice(0, 2) : []),
        ];
        return {
          updateOne: {
            filter,
            update: {
              $setOnInsert: {
                deck: deckId,
                ...insertKey,
                kind: "KANJI" as const,
                origin: "import" as const,
              },
              $set: {
                kanji: k._id,
                front: k.char,
                back: backParts.join(" — ") || k.char,
                reading: readingParts.join(" · "),
                hanViet: k.hanViet || "",
                order: k.rank || idx + 1,
                tags: [level],
              },
            },
            upsert: true,
          },
        };
      });

      await this.cardModel.bulkWrite(ops, { ordered: false });
      total += ops.length;
    }
    return total;
  }
}
