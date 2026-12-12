import test from "node:test";
import assert from "node:assert/strict";
import { isSafeUrl, sanitizeHtml } from "../../src/lib/sanitize.js";
import { isFreeHalfBook, freeHalfStoriesByBand } from "./freeHalfAllowlist.js";
import { bindGrownUpGate, requestGrownUp } from "../../src/lib/grownUpGate.js";

const WEEK = new Date(Date.UTC(2026, 0, 12));

function story(id, title, age) {
  return { id, title, age_min: age, age_max: age + 2, bookType: "Storybook", category: "Picture Book" };
}

test("safe URLs allow site paths and web links, and reject protocol-relative URLs", () => {
  assert.equal(isSafeUrl("/books/the-kite"), true);
  assert.equal(isSafeUrl("https://example.com/guide"), true);
  assert.equal(isSafeUrl("mailto:hello@example.com"), true);
  assert.equal(isSafeUrl("//evil.example/phish"), false);
  assert.equal(isSafeUrl("javascript:alert(1)"), false);
  assert.equal(isSafeUrl("data:text/html,hi"), false);
  assert.equal(isSafeUrl("/\\evil.example"), false);
});

test("HTML without a DOM parser is reduced to text", () => {
  const raw = '<form action="//evil.example"><img src=x onerror="alert(1)"><script>alert(1)</script>Hello</form>';
  const clean = sanitizeHtml(raw);
  assert.equal(clean.includes("onerror"), false);
  assert.equal(clean.includes("<script"), false);
  assert.equal(clean.includes("<form"), false);
  assert.equal(clean.includes("Hello"), true);
});

test("free half is only this week's children's stories", () => {
  const books = [
    story("a", "Apple", 4),
    story("b", "Banana", 4),
    story("c", "Cherry", 4),
    story("d", "Date", 4),
    { id: "adult", title: "Adult Novel", category: "Fiction", age_min: 16, age_max: 18, bookType: "Novel" },
    { id: "color", title: "Color Book", age_min: 4, age_max: 6, bookType: "Coloring Book" },
  ];
  const picked = freeHalfStoriesByBand(books, WEEK).flatMap((group) => group.books.map((book) => book.id));
  assert.equal(picked.length, 3);
  assert.equal(picked.includes("adult"), false);
  assert.equal(picked.includes("color"), false);
  for (const id of picked) assert.equal(isFreeHalfBook({ id }, books, WEEK), true);
  const leftOut = ["a", "b", "c", "d"].find((id) => !picked.includes(id));
  assert.equal(isFreeHalfBook({ id: leftOut }, books, WEEK), false);
  assert.equal(isFreeHalfBook({ id: "adult" }, books, WEEK), false);
});

test("the grown-up gate does not pass when it is not on the page", async () => {
  bindGrownUpGate(null);
  assert.equal(await requestGrownUp(), false);
});
