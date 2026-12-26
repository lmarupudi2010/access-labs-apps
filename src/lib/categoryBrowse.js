import { base44 } from "@/api/base44Client";

// Digital Products now sits inside the Printables menu, so it is not added
// again as a seventh top-level item.
export const CATEGORY_NAV = [];

// These used to sit in the Print menu. Coloring packs and bundles belong on
// Digital Products. Activity packs has its own page. Matching is by address,
// which translation does not change.
const RETIRED_PRINT_LINKS = new Set([
  "/coloring-packs",
  "/catalog/digital?category=Printable",
  "/catalog/digital?category=Bundle",
]);

export function withCategoryNav(groups, t = (text) => text) {
  const next = (Array.isArray(groups) ? groups : []).map((group) => {
    if (group.label !== "Print" && group.label !== t("Print") && group.label !== "Printables" && group.label !== t("Printables")) return group;
    if (!group.links) return group;
    return {
      ...group,
      links: group.links.filter((link) => !RETIRED_PRINT_LINKS.has(link.to)),
    };
  });
  const groupLabels = new Set(next.map((group) => group.label));
  const additions = CATEGORY_NAV.filter((item) => !groupLabels.has(item.label) && !groupLabels.has(t(item.label))).map(
    (item) => ({ label: t(item.label), to: item.to })
  );
  const insertAt = next.findIndex((group) => group.label === "Family Safety" || group.label === t("Family Safety") || group.label === "Safety" || group.label === t("Safety"));
  if (insertAt < 0) return [...next, ...additions];
  return [...next.slice(0, insertAt), ...additions, ...next.slice(insertAt)];
}

// Every published record, past the first page. A category page that stops at
// 200 hides the rest of the shelf.
export async function loadPublished(entityName, query = {}) {
  const loaded = [];
  const seen = new Set();
  let cursor = null;
  let skip = 0;
  for (let guard = 0; guard < 20; guard += 1) {
    const page = await base44.entities[entityName].filter(
      { isPublished: true, ...query },
      { limit: 200, skip, ...(cursor ? { cursor } : {}) }
    );
    const rows = Array.isArray(page) ? page : page?.items || [];
    let added = 0;
    for (const row of rows) {
      if (!row?.id || seen.has(row.id)) continue;
      seen.add(row.id);
      loaded.push(row);
      added += 1;
    }
    if (!added) break;
    if (!Array.isArray(page) && page?.has_more && page.next_cursor) {
      cursor = page.next_cursor;
      continue;
    }
    if (rows.length < 200) break;
    skip += rows.length;
    cursor = null;
  }
  return loaded;
}
