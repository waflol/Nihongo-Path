#!/usr/bin/env node
/**
 * Remove duplicate grammar points and link confusable ones (compareWith).
 * Data: scripts/data/grammar-dedupe.json
 *  - remove: [{ id, keep }] — `id` is a duplicate of `keep`. It is deleted only when no flashcard
 *    points at it; `compareWith` links to it are repointed to `keep`. Removed docs are backed up
 *    (EJSON) under data/grammar/ first.
 *  - confusable: [{ a, b, note }] — adds a two-way compareWith entry (skipped if already linked).
 *
 * Dry run: node scripts/dedupe-grammar.mjs
 * Write DB: node scripts/dedupe-grammar.mjs --write
 */
import { config as loadDotenv } from "dotenv";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

loadDotenv();
const write = process.argv.includes("--write");
const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, "data", "grammar-dedupe.json"), "utf8"));
const oid = (s) => new mongoose.Types.ObjectId(s);
const plain = (label) => String(label ?? "").replace(/\[[^\]]*\]/g, "");

if (!process.env.MONGODB_URL) throw new Error("MONGODB_URL is not set");
await mongoose.connect(process.env.MONGODB_URL, { autoIndex: false });
try {
  const db = mongoose.connection;
  const grammar = db.collection("grammarpoints");
  const cards = db.collection("flashcards");

  const removable = [];
  for (const r of data.remove) {
    const doc = await grammar.findOne({ _id: oid(r.id) });
    if (!doc) { console.log(`skip (gone): ${r.label}`); continue; }
    if (!(await grammar.findOne({ _id: oid(r.keep) }, { projection: { _id: 1 } }))) { console.log(`skip (keeper missing): ${r.label}`); continue; }
    const refs = await cards.countDocuments({ grammar: oid(r.id) });
    if (refs) { console.log(`skip (${refs} flashcards): ${r.level} ${r.label}`); continue; }
    removable.push({ r, doc });
  }
  console.log(`${removable.length}/${data.remove.length} duplicates removable:`);
  for (const { r, doc } of removable) console.log(`  ${doc.level} ${doc.status} ${r.label} → ${r.keepLabel}`);

  const links = [];
  for (const p of data.confusable) {
    const [a, b] = await Promise.all([grammar.findOne({ _id: oid(p.a) }), grammar.findOne({ _id: oid(p.b) })]);
    if (!a || !b) continue;
    for (const [from, to, toLabel] of [[a, b, p.bLabel], [b, a, p.aLabel]]) {
      if ((from.compareWith ?? []).some((c) => String(c.grammarId) === String(to._id))) continue;
      links.push({ from: from._id, entry: { grammarId: String(to._id), label: plain(toLabel), note: p.note } });
    }
  }
  console.log(`${links.length} compareWith links to add.`);

  if (!write) {
    console.log("Dry run; add --write to persist.");
  } else {
    const dir = join(here, "..", "data", "grammar");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `backup-dedupe-${Date.now()}.ejson`);
    writeFileSync(file, mongoose.mongo.BSON.EJSON.stringify(removable.map((x) => x.doc), { relaxed: false }));
    console.log(`Backed up removed points to ${file}`);
    for (const { r } of removable) {
      await grammar.updateMany({ "compareWith.grammarId": r.id }, { $set: { "compareWith.$[c].grammarId": r.keep } }, { arrayFilters: [{ "c.grammarId": r.id }] });
      await grammar.deleteOne({ _id: oid(r.id) });
    }
    for (const l of links) await grammar.updateOne({ _id: l.from }, { $push: { compareWith: l.entry } });
    console.log(`Removed ${removable.length}; added ${links.length} links.`);
  }
} finally {
  await mongoose.disconnect();
}
