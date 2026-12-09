// The Free Printables subcolumns, in the order the filter bar shows them.
// Stored catalogue values stay as they are (Checklists, Dietitian Advice,
// Parent Guide). These labels are what a family sees. "All" is the union of
// these eight and is not itself a stored category.
//
// Complete books and story files are not columns. A category of Chocolates is
// not a column either: that name is a checklist.
export const FREE_PRINTABLE_COLUMNS = [
  { id: "activity-packs", label: "Activity Packs" },
  { id: "activity-sheets", label: "Activity Sheets" },
  { id: "checklist", label: "Checklist" },
  { id: "coloring-pages", label: "Coloring Pages" },
  { id: "nutrition-guides", label: "Nutrition Guides" },
  { id: "parent-guides", label: "Parent Guides" },
  { id: "planners", label: "Planners" },
  { id: "worksheets", label: "Worksheets" },
];

const COLUMN_BY_CATEGORY = {
  "activity packs": "activity-packs",
  "activity sheets": "activity-sheets",
  checklist: "checklist",
  checklists: "checklist",
  chocolate: "checklist",
  chocolates: "checklist",
  "coloring pages": "coloring-pages",
  "colouring pages": "coloring-pages",
  "nutrition guide": "nutrition-guides",
  "nutrition guides": "nutrition-guides",
  "dietitian advice": "nutrition-guides",
  "parent guide": "parent-guides",
  "parent guides": "parent-guides",
  planner: "planners",
  planners: "planners",
  worksheet: "worksheets",
  worksheets: "worksheets",
};

function categoryKey(value) {
  return String(value || "").trim().toLowerCase();
}

// A story PDF filed on the printables entity. These stay on the book. They are
// not free printables, so they never take a subcolumn or a card under All.
export function isCompleteBookOrStoryFile(item) {
  const category = categoryKey(item?.category);
  const title = String(item?.title || "");
  if (
    category === "complete books" ||
    category === "complete book" ||
    category === "storybook" ||
    category === "storybooks"
  ) {
    return true;
  }
  if (/complete book/i.test(title)) return true;
  if (/classroom reader/i.test(title)) return true;
  return false;
}

// The subcolumn a printable belongs to, or null when it does not belong on
// Free Printables at all.
export function columnForPrintable(item) {
  if (!item || isCompleteBookOrStoryFile(item)) return null;
  const id = COLUMN_BY_CATEGORY[categoryKey(item.category)];
  if (!id) return null;
  return FREE_PRINTABLE_COLUMNS.find((column) => column.id === id) || null;
}

// A ?category= value from an old link, mapped onto a subcolumn id.
// Complete Books, storybooks and anything else return "" so the page shows All.
export function columnIdFromCategory(category) {
  if (!category || isCompleteBookOrStoryFile({ category, title: "" })) return "";
  return COLUMN_BY_CATEGORY[categoryKey(category)] || "";
}
