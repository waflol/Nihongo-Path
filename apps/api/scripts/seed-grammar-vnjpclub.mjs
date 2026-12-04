#!/usr/bin/env node
/**
 * Grammar points listed on https://www.vnjpclub.com/ngu-phap-n5 .. n1 that the catalog does not have.
 * Only the public index data (pattern + Vietnamese gist) is imported: the lesson pages are served
 * scrambled for scripts, so structure/examples are left for an admin to fill in.
 * Points already in the catalog with the same meaning are left untouched.
 * New records are DRAFT; an existing record is never overwritten.
 * Data: scripts/data/vnjpclub-grammar.json ({ added: [{ key, url, level, label, meaning }] })
 *
 * Dry run: node scripts/seed-grammar-vnjpclub.mjs
 * Write DB: node scripts/seed-grammar-vnjpclub.mjs --write
 */
import { config as loadDotenv } from "dotenv";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { GrammarPointSchema } from "../dist/content/schemas/grammar-point.schema.js";

loadDotenv();
const write = process.argv.includes("--write");
const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, "data", "vnjpclub-grammar.json"), "utf8"));

if (!process.env.MONGODB_URL) throw new Error("MONGODB_URL is not set");
await mongoose.connect(process.env.MONGODB_URL, { autoIndex: false });
try {
  const Grammar = mongoose.model("GrammarPoint", GrammarPointSchema, "grammarpoints");

  const records = data.added.map((p) => ({
    sourceProvider: "vnjpclub",
    sourceKey: p.key,
    sourceUrl: p.url,
    label: p.label,
    pattern: p.label,
    meaning: p.meaning,
    forms: [],
    explanations: [],
    senses: [],
    examples: [],
    level: p.level,
    themeIds: [],
    contextIds: [],
    sortOrder: 0,
    lang: "vi",
    status: "DRAFT",
  }));
  for (const r of records) await new Grammar(r).validate();

  console.log(`Validated ${records.length} new DRAFT points.`);
  if (!write) {
    console.log("Dry run; add --write to persist.");
  } else {
    let inserted = 0;
    for (const record of records) {
      const result = await Grammar.updateOne(
        { sourceProvider: record.sourceProvider, sourceKey: record.sourceKey },
        { $setOnInsert: record },
        { upsert: true },
      );
      inserted += result.upsertedCount;
    }
    console.log(`Inserted ${inserted} DRAFT points.`);
  }
} finally {
  await mongoose.disconnect();
}
