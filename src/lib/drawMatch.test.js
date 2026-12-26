import assert from "node:assert/strict";
import test from "node:test";
import {
  animalBookNumber,
  bookNumbers,
  drawPartChoices,
  drawViewPath,
  guideDrawPath,
  isDrawEveryAnimalBook,
  partChoiceLabel,
  partsForBook,
} from "./drawMatch.js";

const host = [
  { label: "Part 1 of 3", books: "Books 1-2: Pets, Farm and Wild Land; Ocean and Water Creatures", pdfUrl: "https://example.com/1.pdf" },
  { label: "Part 2 of 3", books: "Books 3-4: Birds and Flying Creatures; Bugs, Reptiles and Little Creatures", pdfUrl: "https://example.com/2.pdf" },
  { label: "Part 3 of 3", books: "Book 5: Dinosaurs, Prehistoric and Fantasy", pdfUrl: "https://example.com/3.pdf" },
];

test("pair books open the collection part that names them", () => {
  const one = partsForBook({ title: "Draw Every Animal: Books 1 and 2", parts: [] }, host);
  assert.deepEqual(one.map((part) => part.label), ["Part 1 of 3"]);
  const three = partsForBook({ title: "Draw Every Animal: Books 3 and 4", parts: [] }, host);
  assert.deepEqual(three.map((part) => part.label), ["Part 2 of 3"]);
});

test("the complete collection keeps its own three PDFs", () => {
  const book = { title: "Draw Every Animal: Complete 5-Book Collection", parts: host };
  const parts = partsForBook(book, []);
  assert.equal(parts.length, 3);
  assert.equal(bookNumbers(book.title).size, 0);
});

test("each parent-guide book opens its drawing PDF", () => {
  assert.equal(animalBookNumber("Draw Every Animal Book 1 - Parents and Teachers Guide"), 1);
  assert.equal(guideDrawPath({ title: "Draw Every Animal Book 1 - Parents and Teachers Guide" }), "/draw/draw-every-animal-complete-5-book-collection/1");
  assert.equal(guideDrawPath({ title: "Draw Every Animal Book 2 - Parents and Teachers Guide" }), "/draw/draw-every-animal-complete-5-book-collection/1");
  assert.equal(guideDrawPath({ title: "Draw Every Animal Book 4 - Parents and Teachers Guide" }), "/draw/draw-every-animal-complete-5-book-collection/2");
  assert.equal(guideDrawPath({ title: "Draw Every Animal Book 5 - Parents and Teachers Guide" }), "/draw/draw-every-animal-complete-5-book-collection/3");
  assert.equal(guideDrawPath({ title: "The Little Mouse" }), "");
});

test("each of the five books offers every real part before any page opens", () => {
  const titles = [1, 2, 3, 4, 5].map((n) => `Draw Every Animal Book ${n}`);
  for (const title of titles) {
    const choices = drawPartChoices({ title, parts: [] }, host);
    assert.equal(choices.length, 3);
    assert.deepEqual(
      choices.map((_, index) => partChoiceLabel(index + 1, choices.length)),
      ["1 of 3", "2 of 3", "3 of 3"]
    );
  }
});

test("a single animal book code opens the part that holds that book", () => {
  assert.equal(drawViewPath({ title: "Draw Every Animal Book 5", slug: "draw-every-animal-book-5", parts: [] }), "/draw/draw-every-animal-book-5/3");
  assert.equal(drawViewPath({ title: "Draw Every Animal Book 1", slug: "draw-every-animal-book-1", parts: [] }), "/draw/draw-every-animal-book-1/1");
});

test("a book with its own parts uses that count", () => {
  const book = { title: "Draw Every Animal: Complete 5-Book Collection", parts: host };
  const choices = drawPartChoices(book, []);
  assert.equal(choices.length, host.length);
  assert.equal(partChoiceLabel(2, choices.length), "2 of 3");
});

test("only Draw Every Animal books are recognised", () => {
  assert.equal(isDrawEveryAnimalBook({ title: "Draw Every Animal: Books 1 and 2" }), true);
  assert.equal(isDrawEveryAnimalBook({ slug: "draw-every-animal-books-3-and-4" }), true);
  assert.equal(isDrawEveryAnimalBook({ title: "The Little Mouse" }), false);
});
