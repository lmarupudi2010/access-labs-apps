// The four certificate designs a grown-up can choose between. Only the id is
// carried around: the look lives in the award stylesheet (on the page and on the
// printed sheet) and in the PDF drawing, so all of them stay in step. The last
// design is the visitor's own uploaded artwork.
export const AWARD_TEMPLATES = [
  {
    id: "star",
    label: "Star Reader",
    blurb: "Teal band, gold stars",
    heading: "Star Reader Award",
  },
  {
    id: "artist",
    label: "Creative Artist",
    blurb: "Coral arch, paint dots",
    heading: "Creative Artist Award",
  },
  {
    id: "safety",
    label: "Safety Expert",
    blurb: "Navy banner, shield badge",
    heading: "Safety Expert Award",
  },
  {
    id: "custom",
    label: "Your own image",
    blurb: "Upload your artwork",
    heading: "Award of Achievement",
  },
];

export function awardTemplate(id) {
  return AWARD_TEMPLATES.find((template) => template.id === id) || AWARD_TEMPLATES[0];
}