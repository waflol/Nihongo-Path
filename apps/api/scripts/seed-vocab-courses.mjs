/**
 * Turn the imported textbook / industry vocabulary decks into shared courses
 * (one per deck category) so the admin can edit, publish and delete them.
 * Only decks in no shared course are touched, so it is safe to re-run after an
 * import — but it also brings back a course the admin deleted.
 *
 * Dry run: node --env-file=.env scripts/seed-vocab-courses.mjs
 * Write:   node --env-file=.env scripts/seed-vocab-courses.mjs --write
 */
import mongoose from "mongoose";

const write = process.argv.includes("--write");
await mongoose.connect(process.env.MONGODB_URL);
const db = mongoose.connection.db;
const courses = db.collection("flashcardcourses");

const taken = new Set(
  (await courses.find({ user: null }).toArray()).flatMap((c) => c.decks.map(String)),
);
const decks = (
  await db
    .collection("flashcarddecks")
    .find(
      { shared: true, systemKey: /^(book|industry):/, pillar: { $nin: ["grammar", "kanji"] } },
      { projection: { title: 1, category: 1, level: 1, systemKey: 1 } },
    )
    .toArray()
).filter((d) => !taken.has(String(d._id)));

// Books first, then industry packs; lessons in natural order.
decks.sort(
  (a, b) =>
    a.systemKey.split(":")[0].localeCompare(b.systemKey.split(":")[0]) ||
    a.systemKey.localeCompare(b.systemKey, "en", { numeric: true }),
);
const groups = new Map();
for (const d of decks) {
  const key = d.category?.trim() || "Khác";
  groups.set(key, [...(groups.get(key) ?? []), d]);
}

// Display order; inserted last-first because the app lists courses newest first.
const ORDER = ["Minna", "Mimikara N3", "Mimikara N2", "Mimikara N1"];
const rank = (title) => (ORDER.indexOf(title) + 1 || ORDER.length + 1);
for (const [title, list] of [...groups].sort(([a], [b]) => rank(a) - rank(b)).reverse()) {
  const level = list.every((d) => d.level === list[0].level) ? (list[0].level ?? "") : "";
  console.log(`${write ? "write" : "dry"}  ${title}  ${list.length} decks  ${level}`);
  if (!write) continue;
  const now = new Date();
  await courses.updateOne(
    { user: null, pillar: "vocab", title },
    {
      $addToSet: { decks: { $each: list.map((d) => d._id) } },
      $set: { updatedAt: now },
      $setOnInsert: { level, status: "PUBLISHED", createdAt: now },
    },
    { upsert: true },
  );
}
await mongoose.disconnect();
