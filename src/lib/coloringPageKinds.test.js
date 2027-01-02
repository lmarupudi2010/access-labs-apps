import test from "node:test";
import assert from "node:assert/strict";
import { holdsPicture, nearestPicture } from "./coloringPageKinds.js";

const book = {
  1: "Forest Friends Coloring Book", 2: "This Book Belongs To Name: Age: Date:", 3: "A fox in the ferns", 4: "Try Your Colors Here",
  5: "", 6: "Try Your Colors Here", 7: "Forest Friends Coloring Book 7", 8: "Try your colors here.", 9: "More Books by Rao Marupudi",
};
const ask = (from, step, include) => nearestPicture({
  pages: Object.keys(book).map(Number), from, step, include, pageCount: 9, readText: async (n) => book[n],
});

test("practice, opening and closing pages are not pictures", () => {
  assert.equal(holdsPicture(book[2], 2, 9), false);
  assert.equal(holdsPicture(book[4], 4, 9), false);
  assert.equal(holdsPicture(book[9], 9, 9), false);
  assert.equal(holdsPicture("", 5, 9), true);
});
test("next and previous skip to the next picture", async () => {
  assert.equal(await ask(1, 1, true), 3);
  assert.equal(await ask(3, 1), 5);
  assert.equal(await ask(5, 1), 7);
  assert.equal(await ask(5, -1), 3);
  assert.equal(await ask(3, -1), null);
  assert.equal(await ask(7, 1), null);
});
test("a book the rules do not suit still turns its pages", async () => {
  const pages = Array.from({ length: 20 }, (_, i) => i + 1);
  assert.equal(await nearestPicture({ pages, from: 7, step: 1, pageCount: 60, readText: async () => "Try your colors here" }), 8);
});
