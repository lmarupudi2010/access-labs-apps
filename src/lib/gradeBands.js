// Grade bands a printable pack is filed under, in school order. The values are
// the ones stored on Printable.grade_band by the printableCurriculum function;
// this file only names and orders them for the filters and the card badge.

export const GRADE_BANDS = [
  "Pre-K",
  "Kindergarten",
  "Grade 1",
  "Grade 2",
  "Grade 3",
  "Grade 4",
  "Grade 5",
];

export function gradeBandOrder(band) {
  const index = GRADE_BANDS.indexOf(String(band || "").trim());
  return index === -1 ? GRADE_BANDS.length : index;
}

// The bands that at least one visible pack carries, in school order, so a
// filter never offers a grade that leads to an empty shelf.
export function gradeBandsPresent(items) {
  const present = new Set(
    (Array.isArray(items) ? items : []).map((item) => String(item?.grade_band || "").trim())
  );
  return GRADE_BANDS.filter((band) => present.has(band));
}