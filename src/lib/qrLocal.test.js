import test from "node:test";
import assert from "node:assert/strict";
import { qrImageDataUrl } from "./qrLocal.js";

test("a coloring address becomes a picture made on this site", () => {
  const src = qrImageDataUrl("https://accesslabsapps.com/color/sea-life-coloring-book/4", 180);
  assert.match(src, /^data:image\/gif;base64,/);
  assert.equal(qrImageDataUrl(""), "");
});
