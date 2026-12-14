// The two authors in use across the catalogue. Each book record names one of
// them, and every author name shown on the site links to the matching profile
// page through here — so a name can never point at the other author.
// The descriptions are the profile copy already published on the site.
export const AUTHORS = {
  "Namu Marupudi": {
    name: "Namu Marupudi",
    href: "/author/namu-marupudi",
    role: "Children's Literature Author",
    photoUrl:
      "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/673b5984f_IMG_3532.jpeg",
    blurb:
      "Namu Marupudi is dedicated to creating children's literature that nurtures emotional intelligence, social awareness, and character development. With a growing collection of age-appropriate books in publication, Namu's work helps children navigate complex emotions and social situations through relatable characters and meaningful narratives.",
  },
  "Rao Marupudi": {
    name: "Rao Marupudi",
    href: "/author/rao-marupudi",
    role: "Children's Literature Author",
    initials: "RM",
    photoUrl:
      "https://base44.app/api/apps/6aac5b702d3cebcc19353126/files/mp/public/6aac5b702d3cebcc19353126/e9e6bb1f5_rao-marupudi.jpg",
    blurb:
      "Rao Marupudi writes the Amazing Me value stories by age, from Amazing Little Me for three-year-olds through Twelve: Ready for Anything for age twelve, together with the Twelve: Ready for Anything collection for ages 10 to 13 and the printable colouring and activity workbooks. Each book is built around one value, so a child can finish a story and talk about it with a parent or teacher.",
    // The novel pages carry this longer introduction, in the author's own words,
    // above the spotlight that lists the rest of the shelf.
    novelRole: "Novelist",
    novelBio: [
      "Rao Marupudi writes stories that give readers skills for life: kindness, courage, curiosity and good choices. A highly educated technocrat and the founder of multiple technology companies, he has worked on and managed U.S. defense, space and health projects, and he owns a business in the United States.",
      "He is also the author of Think and Grow Rich with AI. Through Access Labs Apps, his publishing imprint, he shares stories, printables and tools at www.accesslabsapps.com.",
    ],
  },
};

// "Recreated by Rao Marupudi" is the same author as Rao Marupudi. The credit
// printed on the page uses the name, and the "Recreated by" wording is not a
// second person.
export function authorCreditName(name) {
  return String(name || "")
    .replace(/^\s*recreated by\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

// The profile for an author name, matched without regard to case or spacing.
// Returns null for a name that is not one of ours, so a caller can render it
// as plain text rather than link it somewhere wrong.
export function authorProfile(name) {
  const key = authorCreditName(name).toLowerCase();
  if (!key) return null;
  return (
    Object.values(AUTHORS).find((a) => a.name.toLowerCase() === key) || null
  );
}