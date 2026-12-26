import test from "node:test";
import assert from "node:assert/strict";
import {
  accessLabsColoringPath,
  coloringScanDestination,
} from "./coloringScanDestination.js";

test("a scan of page 4 opens page 4 even when the stored share address is page 1", () => {
  const book = {
    slug: "african-textile-patterns-coloring-book",
    coloring_qr_url: "https://accesslabsapps.com/color/african-textile-patterns-coloring-book/1",
  };
  assert.equal(
    coloringScanDestination(book, 4),
    "/color/african-textile-patterns-coloring-book/4"
  );
});

test("a Canva share address does not become the scan destination", () => {
  const book = {
    slug: "happy-mabel-animals-coloring-book-part-1",
    coloring_qr_url: "https://www.canva.com/design/DAHd3GXGMrw/Yt2zxm9OBDiXzO8xEb8zZQ/view",
  };
  assert.equal(
    coloringScanDestination(book, 4),
    "/color/happy-mabel-animals-coloring-book-part-1/4"
  );
});

test("older slugs without a coloring-book suffix keep the requested page", () => {
  assert.equal(
    coloringScanDestination({ slug: "mysterious-book-of-magic" }, 4),
    "/color/mysterious-book-of-magic/4"
  );
});

test("accessLabsColoringPath keeps Access Labs coloring pages and rejects Canva", () => {
  assert.equal(
    accessLabsColoringPath("https://accesslabsapps.com/color/sea-life-coloring-book/4"),
    "/color/sea-life-coloring-book/4"
  );
  assert.equal(accessLabsColoringPath("/color/lets-color/2"), "/color/lets-color/2");
  assert.equal(accessLabsColoringPath("/coloring-packs/kids-mandala/4"), "/coloring-packs/kids-mandala/4");
  assert.equal(accessLabsColoringPath("https://www.canva.com/design/DAGtest/view"), "");
  assert.equal(accessLabsColoringPath("https://www.accesslabsapps.com"), "");
  assert.equal(accessLabsColoringPath("/read/space-adventure-coloring-book"), "");
});
