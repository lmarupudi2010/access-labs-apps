import test from "node:test";
import assert from "node:assert/strict";
import { sizedImageUrl } from "./coverUrl.js";

test("an app file cover is rewritten to the media host", () => {
  assert.equal(
    sizedImageUrl("https://base44.app/api/apps/abc/files/mp/public/abc/cover.jpg"),
    "https://media.base44.com/images/public/abc/cover.jpg"
  );
});

test("a cover that is not an http address is not drawn", () => {
  assert.equal(sizedImageUrl("javascript:alert(1)"), null);
  assert.equal(sizedImageUrl("data:image/png;base64,abc"), null);
  assert.equal(sizedImageUrl("/local/cover.jpg"), null);
  assert.equal(sizedImageUrl({ url: "https://media.base44.com/x.jpg" }), null);
  assert.equal(sizedImageUrl(""), null);
  assert.equal(sizedImageUrl(null), null);
});

test("a real cover address is kept", () => {
  assert.equal(
    sizedImageUrl("https://media.base44.com/images/public/abc/cover.jpg"),
    "https://media.base44.com/images/public/abc/cover.jpg"
  );
  assert.equal(
    sizedImageUrl("https://pub-0e9acf4860f145ee9d7a0253250efc0e.r2.dev/intake/covers/a.jpg"),
    "https://pub-0e9acf4860f145ee9d7a0253250efc0e.r2.dev/intake/covers/a.jpg"
  );
  assert.equal(
    sizedImageUrl("https://lh3.googleusercontent.com/cover.jpg"),
    "https://lh3.googleusercontent.com/cover.jpg"
  );
});
