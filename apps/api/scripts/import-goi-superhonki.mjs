#!/usr/bin/env node
/**
 * Import the Super Goi textbook and industry vocabulary as shared decks.
 *
 * Dry run:   pnpm -C apps/api goi:import
 * Write DB:  pnpm -C apps/api goi:import -- --write
 * One group: pnpm -C apps/api goi:import -- --write --only book:minna
 *            (any systemKey prefix: book, book:mimi-n3, industry, industry:co-khi)
 * Publish:   pnpm -C apps/api goi:import -- --write --publish
 *
 * New decks are DRAFT (learners do not see them). Re-running only adds what is
 * missing: existing decks and cards, including admin edits, are left as they
 * are, so learners keep their progress. `--publish` publishes the selected
 * decks. Needs a built `dist/` (the dev watcher keeps it current).
 */
import { config as loadDotenv } from "dotenv";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { mapGoiBooks, mapGoiIndustries } from "../dist/content/goi-source.js";
import { cardDedupeKey } from "../dist/flashcards/dedupe.js";
import { FlashcardSchema } from "../dist/flashcards/schemas/card.schema.js";
import { FlashcardDeckSchema } from "../dist/flashcards/schemas/deck.schema.js";

loadDotenv();
const here = dirname(fileURLToPath(import.meta.url));
const cacheDir = join(here, "..", "data", "goi", "superhonki");
mkdirSync(cacheDir, { recursive: true });
const base = "https://www.superhonki.com/goi/data";
const headers = { "User-Agent": "vocabulary-importer" };
const MAX_BYTES = 4_000_000;

const args = process.argv.slice(2);
const write = args.includes("--write");
const publish = args.includes("--publish");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : "";
if (args.includes("--only") && !only) throw new Error("--only needs a systemKey prefix");

async function getSource(name) {
  const file = join(cacheDir, `${name}.js`);
  if (!existsSync(file)) {
    const response = await fetch(`${base}/${name}.js`, { headers, signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > MAX_BYTES) throw new Error(`${name}: source exceeds ${MAX_BYTES} bytes`);
    writeFileSync(file, body);
  }
  return readFileSync(file, "utf8");
}

const sources = [];
for (const name of ["giaotrinh", "n5", "n4", "n3", "n2", "n1"]) sources.push(await getSource(name));
const decks = [...mapGoiBooks(sources), ...mapGoiIndustries(await getSource("nganh"))].filter(
  (d) => !only || d.systemKey === only || d.systemKey.startsWith(`${only}:`),
);
if (decks.length === 0) throw new Error("No decks selected");
if (new Set(decks.map((d) => d.systemKey)).size !== decks.length) throw new Error("Duplicate deck keys");

// The same word twice in one lesson would be one card (unique `deck + dedupeKey`).
for (const deck of decks) {
  const seen = new Set();
  deck.cards = deck.cards.filter((c) => {
    c.dedupeKey = cardDedupeKey(c.front, c.back, c.reading);
    if (seen.has(c.dedupeKey)) return false;
    seen.add(c.dedupeKey);
    return true;
  });
}

const summary = new Map();
for (const d of decks) {
  const s = summary.get(d.category) ?? { decks: 0, cards: 0 };
  s.decks += 1;
  s.cards += d.cards.length;
  summary.set(d.category, s);
}
for (const [category, s] of summary) console.log(`${category}: ${s.decks} decks, ${s.cards} cards`);
console.log(`Total: ${decks.length} decks, ${decks.reduce((n, d) => n + d.cards.length, 0)} cards`);
if (!write) {
  console.log("Dry run; add --write to persist (new decks are DRAFT).");
  process.exit(0);
}
if (!process.env.MONGODB_URL) throw new Error("MONGODB_URL is not set");
await mongoose.connect(process.env.MONGODB_URL, { autoIndex: false, maxPoolSize: 3 });
const Deck = mongoose.model("FlashcardDeck", FlashcardDeckSchema);
const Card = mongoose.model("Flashcard", FlashcardSchema);

let newDecks = 0;
let newCards = 0;
// One at a time: deck `_id` order is the lesson order the app lists them in.
for (const { cards, systemKey, ...fields } of decks) {
  let deck = await Deck.findOne({ systemKey }, { _id: 1 }).lean();
  if (!deck) {
    deck = await Deck.create({ ...fields, systemKey, pillar: "vocab", shared: true, user: null, status: "DRAFT" });
    newDecks += 1;
  }
  const existing = await Card.find({ deck: deck._id }, { tags: 1, dedupeKey: 1 }).lean();
  const have = new Set(existing.flatMap((c) => [c.dedupeKey, ...(c.tags ?? [])]));
  const missing = cards
    .filter((c) => !have.has(c.dedupeKey) && !have.has(`goi:${c.sourceId}`))
    .map(({ sourceId, ...c }) => ({
      ...c,
      deck: deck._id,
      kind: "VOCABULARY",
      origin: "import",
      tags: [`goi:${sourceId}`],
    }));
  if (missing.length) await Card.insertMany(missing);
  newCards += missing.length;
  if (publish) await Deck.updateOne({ _id: deck._id }, { $set: { status: "PUBLISHED" } });
}
console.log(`Added ${newDecks} decks and ${newCards} cards${publish ? `; published ${decks.length} decks` : ""}.`);
await mongoose.disconnect();
