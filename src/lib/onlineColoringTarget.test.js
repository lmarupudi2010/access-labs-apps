import test from "node:test";
import assert from "node:assert/strict";
import { findPilotForBook, onlineColoringPathForBook } from "./onlineColoringTarget.js";

test("My First Colors catalogue book opens the pilot pack canvas", () => {
  const book = {
    bookType: "Coloring Book",
    slug: "my-first-colors-coloring-book",
    title: "My First Colors Coloring Book",
    catalogNumber: "ST-0558",
  };
  assert.equal(findPilotForBook(book)?.slug, "my-first-colors");
  assert.equal(onlineColoringPathForBook(book), "/coloring-packs/my-first-colors/1");
  assert.equal(onlineColoringPathForBook(book, "?page=3"), "/coloring-packs/my-first-colors/3");
});

test("Kids Mandala catalogue book opens the mandala pilot pack", () => {
  const book = {
    bookType: "Coloring Book",
    slug: "kids-mandala-coloring-book",
    title: "Kids Mandala Coloring Book",
  };
  assert.equal(onlineColoringPathForBook(book, "?page=12"), "/coloring-packs/kids-mandala/12");
});

test("other coloring books use the /color short link", () => {
  const book = {
    bookType: "Coloring Book",
    slug: "sea-life-coloring-book",
    title: "Sea Life Coloring Book",
  };
  assert.equal(onlineColoringPathForBook(book), "/color/sea-life-coloring-book/1");
});

test("activity workbooks are not sent to online coloring from /read", () => {
  const book = {
    bookType: "Activity/Workbook",
    slug: "smart-kids-activity-book",
    title: "Smart Kids Activity Book",
  };
  assert.equal(onlineColoringPathForBook(book), "");
});
