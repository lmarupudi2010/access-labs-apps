import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isAdultHealthBook, isAdultSectionBook, isRestrictedBook, withoutRestrictedBooks } from "./restrictedBooks.js";

describe("adult novels stay off the children's site", () => {
  it("keeps a children's Fiction book with a young age", () => {
    assert.equal(
      isRestrictedBook({ category: "Fiction", bookType: "Storybook", age_min: 6, age_max: 8 }),
      false
    );
  });

  it("hides a Novel, a 13+ Fiction title, and Fiction with no age", () => {
    assert.equal(isRestrictedBook({ bookType: "Novel", category: "Fiction", age_min: 16, age_max: 99 }), true);
    assert.equal(isRestrictedBook({ category: "Fiction", age_min: 13, age_max: 17 }), true);
    assert.equal(isRestrictedBook({ category: "Fiction", title: "Tide, Fire and Glass" }), true);
  });

  it("keeps the adult health book off children's lists and on the adult shelf", () => {
    const english = { slug: "complete-guide-for-health-and-fitness", title: "Complete Health and Fitness Guide", category: "Non-Fiction", age_min: 18, age_max: 99 };
    const telugu = { slug: "complete-health-and-fitness-guide-telugu", title: "సంపూర్ణ ఆరోగ్య మరియు ఫిట్‌నెస్ గైడ్", category: "Non-Fiction", ageRange: "Ages 18+" };
    assert.equal(isAdultHealthBook(english), true);
    assert.equal(isRestrictedBook(telugu), true);
    assert.equal(isAdultSectionBook(english), true);
    assert.deepEqual(
      withoutRestrictedBooks([
        english,
        telugu,
        { slug: "kid-story", category: "Picture Book", bookType: "Storybook", age_min: 4, age_max: 7 },
      ]).map((book) => book.slug),
      ["kid-story"]
    );
  });

  it("drops adult novels from a shelf list", () => {
    const kept = withoutRestrictedBooks([
      { id: "1", category: "Picture Book", bookType: "Storybook", age_min: 4, age_max: 7 },
      { id: "2", bookType: "Novel", category: "Fiction", age_min: 16, age_max: 18 },
    ]);
    assert.deepEqual(kept.map((book) => book.id), ["1"]);
  });
});
