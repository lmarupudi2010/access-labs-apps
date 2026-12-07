// On-screen pilot for Print → Coloring packs.
// My First Colors is one of the published coloring books (catalog ST-0558,
// ages 3–7). These eight pictures are the first coloring pages of its
// print PDF, with the cover, title page, and blank backs left out.
// The files live in public/ so a phone can color them with no download
// and no catalogue request.

export const COLORING_PACKS_PATH = "/coloring-packs";

// The preview shelf the Coloring packs link used to open. Kept so a family
// can still reach the other packs.
export const COLORING_PACKS_CATALOG = "/catalog/digital?category=Coloring%20Book";

export const COLORING_PILOT = {
  title: "My First Colors Coloring Book",
  ages: "Ages 3–7",
  catalogNumber: "ST-0558",
  pages: [
    { number: 1, title: "Apple", src: "/coloring/my-first-colors/01.png" },
    { number: 2, title: "Strawberry", src: "/coloring/my-first-colors/02.png" },
    { number: 3, title: "Fire truck", src: "/coloring/my-first-colors/03.png" },
    { number: 4, title: "Ladybug", src: "/coloring/my-first-colors/04.png" },
    { number: 5, title: "Heart", src: "/coloring/my-first-colors/05.png" },
    { number: 6, title: "Orange", src: "/coloring/my-first-colors/06.png" },
    { number: 7, title: "Carrot", src: "/coloring/my-first-colors/07.png" },
    { number: 8, title: "Pumpkin", src: "/coloring/my-first-colors/08.png" },
  ],
};

export function coloringPackPagePath(number) {
  return `${COLORING_PACKS_PATH}/${number}`;
}

export function findPilotPage(number) {
  const n = Number(number);
  return COLORING_PILOT.pages.find((page) => page.number === n) || null;
}
