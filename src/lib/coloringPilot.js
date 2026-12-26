import { wordMatches } from "./searchFuzzy.js";

// On-screen books for Print → Coloring packs.
// Pictures live in public/ so a phone can color them with no download
// and no catalogue request.

export const COLORING_PACKS_PATH = "/coloring-packs";

// The preview shelf the Coloring packs link used to open. Kept so a family
// can still reach the other packs.
export const COLORING_PACKS_CATALOG = "/catalog/digital?category=Coloring%20Book";

const MANDALA_TITLES = [
  "Lion",
  "Elephant",
  "Butterfly",
  "Owl",
  "Peacock",
  "Turtle",
  "Fish",
  "Dragonfly",
  "Cat",
  "Dog",
  "Rabbit",
  "Bird in flight",
  "Fox",
  "Horse",
  "Bee",
  "Swan",
  "Octopus",
  "Snail",
  "Parrot",
  "Giraffe",
  "Sunflower",
  "Lotus",
  "Daisy",
  "Rose",
  "Tulip",
  "Leaf circle",
  "Tree of life",
  "Sun and rays",
  "Moon and stars",
  "Snowflake",
  "Rainbow rings",
  "Shell",
  "Waves",
  "Mountain and sun",
  "Garden blooms",
  "Feather",
  "Heart pattern",
  "Star pattern",
  "Flower of petals",
  "Paisley pattern",
  "Geometric squares",
  "Circles in circles",
  "Zigzag ring",
  "Diamond ring",
  "Wheel of flowers",
  "Spiral",
  "Simple petals",
  "Bubbles",
  "Clouds and raindrops",
  "Happy sun face",
];

function pages(folder, titles) {
  return titles.map((title, index) => {
    const number = index + 1;
    const file = String(number).padStart(2, "0");
    return { number, title, src: `/coloring/${folder}/${file}.png` };
  });
}

export const COLORING_BOOKS = [
  {
    slug: "my-first-colors",
    title: "My First Colors Coloring Book",
    ages: "Ages 3–7",
    catalogNumber: "ST-0558",
    // First coloring pages of the print PDF. Cover, title page, and blank
    // backs are left out.
    pages: pages("my-first-colors", [
      "Apple",
      "Strawberry",
      "Fire truck",
      "Ladybug",
      "Heart",
      "Orange",
      "Carrot",
      "Pumpkin",
    ]),
  },
  {
    slug: "kids-mandala",
    title: "Kids Mandala Coloring Book",
    bookNumber: "558",
    // Page pictures from book 558. The painted front and back covers are
    // not coloring pages.
    pages: pages("kids-mandala", MANDALA_TITLES),
  },
];

// The first pilot book. Kept so older imports still resolve.
export const COLORING_PILOT = COLORING_BOOKS[0];

export function coloringBookPath(slug) {
  return `${COLORING_PACKS_PATH}/${slug}`;
}

export function coloringPackPagePath(slug, number) {
  return `${COLORING_PACKS_PATH}/${slug}/${number}`;
}

export function findColoringBook(slug) {
  return COLORING_BOOKS.find((book) => book.slug === slug) || null;
}

// Site search looks here because these packs are not catalogue book records.
export function searchColoringPacks(term) {
  const words = String(term || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return [];
  return COLORING_BOOKS.filter((book) => {
    const text = [book.title, book.slug, ...(book.pages || []).map((page) => page.title)]
      .join(" ")
      .toLowerCase();
    return words.every((word) => wordMatches(text, word));
  });
}

export function findColoringPage(book, number) {
  const n = Number(number);
  if (!book || !Number.isFinite(n)) return null;
  return book.pages.find((page) => page.number === n) || null;
}

export function findPilotPage(number) {
  return findColoringPage(COLORING_PILOT, number);
}
