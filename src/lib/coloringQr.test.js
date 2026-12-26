import test from "node:test";
import assert from "node:assert/strict";
import {
  COLORING_PUBLIC_ORIGIN,
  coloringShortPath,
  coloringShortUrl,
  preferredColoringQrUrl,
} from "./coloringQr.js";

test("preferredColoringQrUrl trims Book.coloring_qr_url", () => {
  assert.equal(preferredColoringQrUrl({ coloring_qr_url: "  https://www.canva.com/s/ABC  " }), "https://www.canva.com/s/ABC");
  assert.equal(preferredColoringQrUrl({}), "");
  assert.equal(preferredColoringQrUrl(null), "");
});

// A book with its own share address is opened through the counted link first.
// The printed code keeps the requested page and stays on Access Labs.
test("coloringShortUrl routes a book with its own share address through /c/", () => {
  const book = {
    slug: "sweet-treats-and-cute-food-coloring-book",
    id: "6b12b92501c7e4b7b879a840",
    coloring_qr_url: "https://www.canva.com/design/DAGtest/view",
  };
  const printed = new URL(coloringShortUrl(book, 3));
  assert.equal(
    printed.href,
    `${COLORING_PUBLIC_ORIGIN}/c/sweet-treats-and-cute-food-coloring-book/3`
  );
  assert.equal(printed.hostname, "accesslabsapps.com");
  assert.equal(printed.hostname, new URL(COLORING_PUBLIC_ORIGIN).hostname);
  assert.notEqual(printed.hostname, new URL(book.coloring_qr_url).hostname);
});

test("a stored page-1 share address still prints the requested page", () => {
  const book = {
    slug: "african-textile-patterns-coloring-book",
    coloring_qr_url: "https://accesslabsapps.com/color/african-textile-patterns-coloring-book/1",
  };
  assert.equal(
    coloringShortUrl(book, 4),
    `${COLORING_PUBLIC_ORIGIN}/c/african-textile-patterns-coloring-book/4`
  );
});

test("coloringShortUrl falls back to /color/{slug}/{page}", () => {
  const book = { slug: "sea-life-coloring-book", id: "abc" };
  assert.equal(coloringShortPath(book, 2), "/color/sea-life-coloring-book/2");
  assert.equal(coloringShortUrl(book, 2), `${COLORING_PUBLIC_ORIGIN}/color/sea-life-coloring-book/2`);
});

test("empty coloring_qr_url keeps the slug path", () => {
  const book = { slug: "axolotl-coloring-book", coloring_qr_url: "   " };
  assert.equal(coloringShortUrl(book, 1), `${COLORING_PUBLIC_ORIGIN}/color/axolotl-coloring-book/1`);
});