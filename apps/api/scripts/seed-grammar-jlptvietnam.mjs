#!/usr/bin/env node
/**
 * Reconcile the jlptvietnam.com grammar list (https://jlptvietnam.com/danh-sach-ngu-phap-tieng-nhat,
 * 652 points) with the catalog:
 *  - `matched`: points that already exist here with the same meaning -> status PUBLISHED.
 *  - `added`:   points that do not exist -> inserted as DRAFT (provider `jlptvietnam`);
 *               an existing record is never overwritten, so admin edits survive a re-run.
 * Data: scripts/data/jlptvietnam-grammar.json ({ matched: [{site, dbIds}], added: [...] }).
 *
 * Dry run: node scripts/seed-grammar-jlptvietnam.mjs
 * Write DB: node scripts/seed-grammar-jlptvietnam.mjs --write
 */
import { config as loadDotenv } from "dotenv";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { GrammarPointSchema } from "../dist/content/schemas/grammar-point.schema.js";

loadDotenv();
const write = process.argv.includes("--write");
const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, "data", "jlptvietnam-grammar.json"), "utf8"));

if (!process.env.MONGODB_URL) throw new Error("MONGODB_URL is not set");
await mongoose.connect(process.env.MONGODB_URL, { autoIndex: false });
try {
  const Grammar = mongoose.model("GrammarPoint", GrammarPointSchema, "grammarpoints");

  const records = data.added.map((p) => {
    const examples = p.examples.map(([sentence, translation]) => ({ sentence, translation }));
    return {
      sourceProvider: "jlptvietnam",
      sourceKey: p.key,
      sourceUrl: p.url,
      label: p.label,
      pattern: p.pattern || p.label,
      meaning: p.meaning,
      coreExplanation: p.explanation,
      forms: p.forms,
      explanations: p.explanation ? [p.explanation] : [],
      senses: [{ no: 1, examples }],
      examples,
      level: p.level,
      themeIds: [],
      contextIds: [],
      sortOrder: 0,
      lang: "vi",
      status: "DRAFT",
    };
  });
  for (const r of records) await new Grammar(r).validate();

  const ids = [...new Set(data.matched.flatMap((m) => m.dbIds))].map((id) => new mongoose.Types.ObjectId(id));
  const toPublish = await Grammar.find({ _id: { $in: ids }, status: "DRAFT" }, { _id: 1, status: 1, label: 1 }).lean();
  console.log(`Validated ${records.length} new DRAFT points; ${ids.length} matched points (${toPublish.length} still DRAFT -> PUBLISHED).`);

  if (!write) {
    console.log("Dry run; add --write to persist.");
  } else {
    const dir = join(here, "..", "data", "grammar");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `backup-jlptvietnam-status-${Date.now()}.ejson`);
    writeFileSync(file, mongoose.mongo.BSON.EJSON.stringify(toPublish, { relaxed: false }));
    console.log(`Backed up previous status to ${file}`);
    let inserted = 0;
    for (const record of records) {
      const result = await Grammar.updateOne(
        { sourceProvider: record.sourceProvider, sourceKey: record.sourceKey },
        { $setOnInsert: record },
        { upsert: true },
      );
      inserted += result.upsertedCount;
    }
    const res = await Grammar.updateMany({ _id: { $in: toPublish.map((d) => d._id) }, status: "DRAFT" }, { $set: { status: "PUBLISHED" } });
    console.log(`Inserted ${inserted} DRAFT points; published ${res.modifiedCount}.`);
  }
} finally {
  await mongoose.disconnect();
}
