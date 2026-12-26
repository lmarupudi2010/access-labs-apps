import test from "node:test";
import assert from "node:assert/strict";
import { HERO_COVER_LIMIT, HERO_ROTATE_MS, newestHeroCovers, selectHeroCovers } from "./heroCovers.js";

test("hero rotation lasts four seconds and caps at 500 covers", () => {
  assert.equal(HERO_ROTATE_MS, 4000);
  assert.equal(HERO_COVER_LIMIT, 500);
});

test("newest books lead the rotation", () => {
  const ordered = newestHeroCovers([
    { id: "old", created_date: "2026-01-01T00:00:00Z" },
    { id: "new", created_date: "2026-12-25T00:00:00Z" },
    { id: "mid", created_date: "2026-06-01T00:00:00Z" },
  ]);
  assert.deepEqual(
    ordered.map((book) => book.id),
    ["new", "mid", "old"]
  );
});

test("the hero uses every cover when fewer than 500 exist", () => {
  const books = Array.from({ length: 12 }, (_, i) => ({
    id: `b${i}`,
    created_date: `2026-01-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
  }));
  assert.equal(selectHeroCovers(books).length, 12);
});

test("the hero stops at 500 covers and keeps the newest", () => {
  const books = Array.from({ length: 520 }, (_, i) => ({
    id: `b${i}`,
    created_date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
  }));
  const picked = selectHeroCovers(books);
  assert.equal(picked.length, 500);
  assert.equal(picked[0].id, "b519");
  assert.equal(picked[499].id, "b20");
});
