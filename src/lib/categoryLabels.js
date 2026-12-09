// Visitor-facing wording for category values stored in the catalogue.
//
// The stored values are unchanged — a DigitalProduct or Book keeps its category
// and theme exactly as saved ("Coloring Book"), so filtering, counts and the
// coloring-book download/print actions keep working. Only the label shown on
// screen comes from this map. To revert, delete the entry.
const CATEGORY_LABELS = {
  "coloring book": "Coloring Activity Workbooks",
  "coloring books": "Coloring Activity Workbooks",
  // No reviewer is named for the nutrition sheets, so the stored category value
  // is shown as what it is: a nutrition guide.
  "dietitian advice": "Nutrition Guides",
  "nutrition guide": "Nutrition Guides",
  // The free printables subcolumn is one word. The stored value is plural.
  checklists: "Checklist",
  checklist: "Checklist",
  // Not a printables column. A sheet filed under this name is a checklist.
  chocolates: "Checklist",
  chocolate: "Checklist",
  "parent guide": "Parent Guides",
};

// The label to display for a stored category or theme value.
export function categoryLabel(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  return CATEGORY_LABELS[text.toLowerCase()] || text;
}