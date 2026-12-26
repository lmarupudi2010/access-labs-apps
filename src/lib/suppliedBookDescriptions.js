// Story summaries the owner supplied in the December 25, 2026 site
// recommendations. Used only when the book record itself has no description.
// A book that is not on this list is left blank rather than given an invented
// summary.

const BY_TITLE = {
  "cover for me":
    "When Julian asks Desmond to cover for him, a half-truth starts to grow. A story about honesty and friendship for ages 9-12 by Rao Marupudi.",
  "half now, half later":
    "Dev spends his $40 fast. Maren won’t spend a cent. Grandpa Walt shows them a better way. A money story for ages 9-12 by Rao Marupudi.",
  "not this time":
    "Keira always fixes everyone’s group projects, until she learns to say no. A story about fairness and boundaries for ages 9-12 by Rao Marupudi.",
  "one step closer to the diving board":
    "Ruby thinks the tall diving board isn’t for her, until she tries one step at a time. A story about courage for ages 6-8 by Rao Marupudi.",
  "her side of the favorite":
    "Maya is sure her little brother gets all the attention, until a garden project shows her another side. For ages 9-12 by Rao Marupudi.",
  "almost posted":
    "Harper is one box away from sharing her address online when she stops to ask Dad. A digital safety story for ages 9-12 by Rao Marupudi.",
  "the notebook with five dollars in it":
    "Theo wants a drone, but his $5 allowance keeps vanishing. Then he makes a plan. A story about saving for ages 9-12 by Rao Marupudi.",
  "my own timer, not yours":
    "Milo always wants five more minutes on his tablet, so he sets his own timer. A screen-time story for ages 6-8 by Rao Marupudi.",
  "the load that turned everything pink":
    "Milo’s first try at laundry turns all the whites pink. His sister helps him try again. A funny life skills story for ages 6-8 by Rao Marupudi.",
  "the click, then the scooter":
    "Jonah wants to ride right now, but his helmet has to click first. A short safety story for age 6 by Rao Marupudi.",
  "find teta":
    "Leila scrapes her knee and wants to hide it. Instead she goes to find her grandmother, Teta. A safety story for age 7 by Rao Marupudi.",
  "walk, don’t run, by the blue pool":
    "Zuri nearly slips on the wet tiles and learns to walk, not run, by the pool. A water safety story for ages 3-5 by Rao Marupudi.",
  "walk, don't run, by the blue pool":
    "Zuri nearly slips on the wet tiles and learns to walk, not run, by the pool. A water safety story for ages 3-5 by Rao Marupudi.",
  "the red lantern stall":
    "Mei picks the red lantern stall as the family meeting spot before the festival gets crowded. A safety story for age 5 by Rao Marupudi.",
  "the cloth before the new cup":
    "Camila’s juice spills, and she learns to wipe up before asking for more. A story about responsibility for age 5 by Rao Marupudi.",
  "the just-in-case club":
    "When a storm cuts the power, Ben starts a club to get ten houses ready for the next one. A chapter book for ages 7-10 by Rao Marupudi.",
  "ask before you answer":
    "A stranger offers Mila 1,000 free gems if she clicks a link in ten minutes. An online safety chapter book for ages 7-10 by Rao Marupudi.",
};

function keyOf(title) {
  return String(title || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function suppliedBookDescription(book) {
  return BY_TITLE[keyOf(book?.title)] || "";
}

export function bookDescriptionText(book) {
  const stored = String(book?.long_description || book?.description || book?.short_description || "").trim();
  return stored || suppliedBookDescription(book);
}
