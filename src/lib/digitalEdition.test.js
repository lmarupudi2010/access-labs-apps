import test from "node:test";
import assert from "node:assert/strict";
import { digitalEditionPath } from "./digitalEdition.js";

test("digital edition opens the read-along player for any book", () => {
  assert.equal(
    digitalEditionPath({ id: "book-1", hasReadForMe: true }),
    "/read-along/book-1?mode=readToMe"
  );
  assert.equal(
    digitalEditionPath({
      id: "book-2",
      hasReadForMe: false,
      readToMyselfUrl: "https://example.com/myself.pdf",
      isFree: true,
    }),
    "/read-along/book-2?mode=readToMe"
  );
  assert.equal(digitalEditionPath({}), "");
  assert.equal(digitalEditionPath(null), "");
});
