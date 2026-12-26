import test from "node:test";
import assert from "node:assert/strict";
import { listCursor, listRows } from "./entityList.ts";

test("catalog readers accept an array or a cursor page", () => {
  assert.deepEqual(listRows([{ id: "1" }]), [{ id: "1" }]);
  assert.deepEqual(listRows({ items: [{ id: "2" }], has_more: true, next_cursor: "c2" }), [{ id: "2" }]);
  assert.equal(listCursor({ items: [], has_more: true, next_cursor: "c2" }), "c2");
  assert.equal(listCursor([{ id: "1" }]), null);
  assert.deepEqual(listRows(undefined), []);
});
