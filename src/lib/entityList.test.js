import test from "node:test";
import assert from "node:assert/strict";
import { listCursor, listRows } from "./entityList.js";

test("a filter array is the list", () => {
  const rows = [{ id: "a" }, { id: "b" }];
  assert.deepEqual(listRows(rows), rows);
  assert.equal(listCursor(rows), null);
});

test("a cursor page returns its items and the next cursor", () => {
  const page = { items: [{ id: "c" }], has_more: true, next_cursor: "next-1" };
  assert.deepEqual(listRows(page), page.items);
  assert.equal(listCursor(page), "next-1");
});

test("a page with no items, or no page at all, is an empty list", () => {
  assert.deepEqual(listRows(null), []);
  assert.deepEqual(listRows({ has_more: false }), []);
  assert.deepEqual(listRows({ items: null }), []);
  assert.equal(listCursor({ items: [], has_more: false, next_cursor: "ignored" }), null);
});
