// Grouped navigation config for the shared desktop and mobile menu:
// Home, Read, New, Fiction, Non-Fiction, Bookshelf, Print, Family Safety,
// For Teachers, Blog, FAQ, Pricing.
// Shop and checkout sit behind the header's cart icon, never in the menu, and
// About, Contact and Accessibility live in the footer only. The advisor pages
// are not linked anywhere: they stay on disk but are unpublished.
// Nutri Plan 360, Health Plan 360 and SafeCircle stay on the apps page as
// coming soon. They are not menu items and they are not for sale.
//
// A group either lists `columns` (the wide Read panel, each column with its own
// heading) or a flat `links` list (a small dropdown). A group with `to` and no
// children is a plain link, not a menu.
// The series title is spelled once, in one module, so the menu, the footer and
// the pages can never show two versions of it.
import { TOTA_SERIES_NAME } from "@/lib/totaEditions";

export const navGroups = [
  // The way back to the front page, in the menu itself rather than only through
  // the wordmark. A plain link, first in the row.
  { label: "Home", to: "/" },
  {
    label: "Read",
    // The search field sits at the top of this panel. It opens the library
    // already narrowed to a book number, name, theme or category.
    search: { label: "Search books" },
    columns: [
      {
        title: "By age",
        ageThemes: true,
        links: [
          // The children-only shelf, first: one shelf a child can browse with no
          // teen or adult title on it.
          { label: "Children's shelf, ages 3–12", to: "/childrens-books" },
          { label: "Ages 3–5", to: "/books?age=3-5" },
          { label: "Ages 6–8", to: "/books?age=6-8" },
          { label: "Ages 9–12", to: "/books?age=9-12" },
          { label: "Teens", to: "/books?age=13%2B" },
        ],
      },
      {
        title: "By type",
        links: [
          { label: "Read-along", to: "/read-along-library" },
          { label: "Picture books", to: "/books?category=Picture%20Book" },
          { label: "Chapter books", to: "/books?category=Chapter%20Book" },
          { label: "Story collections", to: "/books?category=Bundle%2FCollection" },
          { label: "Fiction", to: "/books?category=Novel" },
          { label: "Non-Fiction", to: "/books?category=Non-Fiction" },
          { label: "Coloring books", to: "/books?category=Coloring%20Book&category=Activity%2FWorkbook" },
          { label: "Series", to: "/series" },
          { label: TOTA_SERIES_NAME, to: "/series/ask-tota-but-why" },
        ],
      },
      {
        title: "Start here",
        links: [
          { label: "Search", to: "/search" },
          { label: "Free preview story", to: "/books?price=free" },
          { label: "Newest books", to: "/books?sort=newest" },
          { label: "Bedtime", to: "/books?theme=bedtime" },
          { label: "What is Read for Me?", to: "/read-for-me" },
        ],
      },
    ],
  },
  // The same shelf as "New this week" under Read: newest first, which is where
  // the festival books for ages 3 to 7 show up. A short top-bar label.
  { label: "New", to: "/books?sort=newest" },
  { label: "Fiction", to: "/books?category=Fiction" },
  { label: "Non-Fiction", to: "/books?category=Non-Fiction" },
  {
    // The reader's own shelf: every book they have started, and the page they
    // left it on. A plain link, like Pricing.
    label: "Bookshelf",
    to: "/my-library",
  },
  // The picture-book read-along shelf (titles 012–020). A plain link, like
  // Bookshelf: it is a shelf of its own, not a filter of the book catalogue.
  { label: "Picture Books", to: "/picture-books" },
  {
    label: "Print",
    links: [
      { label: "Activity Packs", to: "/activity-packs" },
      { label: "Story Printables", to: "/storybook-printables" },
      { label: "Free Printables", to: "/free-printables" },
      { label: "Paid Printables", to: "/paid-printables" },
      // Both printable shelves side by side: every safety sheet and coloring
      // book on one page, filtered by category.
      { label: "Safety sheets & coloring books", to: "/printable-library" },
    ],
  },
  {
    label: "Digital Products",
    links: [
      { label: "Coloring packs", to: "/catalog/digital?category=Coloring%20Packs" },
      { label: "Bundles", to: "/catalog/digital?category=Bundles" },
    ],
  },
  {
    label: "Family Safety",
    links: [
      { label: "Safety Corner", to: "/safety" },
      { label: "Safety sheets", to: "/safety-printables" },
      { label: "Safety sheets & coloring books", to: "/printable-library" },
      { label: "Emergency contact builder", to: "/emergency-contacts" },
      { label: "Nutrition guides", to: "/nutrition" },
      { label: "Family apps – coming soon", to: "/apps" },
    ],
  },
  {
    // One teachers door: /teachers carries the classroom licence as well, so
    // there is no second schools page to choose between.
    label: "For Teachers",
    links: [
      { label: "Teachers hub & classroom licence", to: "/teachers" },
      { label: "Parent & teacher guides", to: "/guides" },
    ],
  },
  // Blog used to live only under For Teachers. Families reach it from the bar.
  { label: "Blog", to: "/blogs" },
  // FAQ stays in the footer as well. The bar uses the same page.
  { label: "FAQ", to: "/faq" },
  { label: "Pricing", to: "/membership" },
];

export const accountGroup = {
  label: "My Account",
  links: [
    { label: "My Library", to: "/library" },
    { label: "Billing", to: "/account" },
    { label: "Progress", to: "/progress" },
    { label: "Teacher dashboard", to: "/teacher" },
    { label: "My Profile", to: "/settings" },
    { label: "Translation studio", to: "/translate" },
    { label: "Site labels", to: "/translate/labels" },
    { label: "Admin", to: "/admin" },
    // Rendered as a button by the menu itself, so signing out is reachable at
    // every width without a second control in the header.
    { label: "Sign out", action: "logout" },
  ],
};

// `t` translates a group's headings and link labels into the language the
// visitor chose; untouched strings come back in English.
function localizeLink(link, t) {
  return { ...link, label: t(link.label) };
}

function localize(group, t) {
  return {
    ...group,
    label: t(group.label),
    search: group.search ? { ...group.search, label: t(group.search.label) } : undefined,
    links: group.links ? group.links.map((link) => localizeLink(link, t)) : undefined,
    columns: group.columns
      ? group.columns.map((column) => ({
          ...column,
          title: t(column.title),
          links: column.links.map((link) => localizeLink(link, t)),
        }))
      : undefined,
  };
}

export function buildNavGroups(
  isAuthenticated,
  isAdmin = false,
  isTranslator = false,
  canEditLabels = false,
  t = (text) => text
) {
  if (!isAuthenticated) return navGroups.map((group) => localize(group, t));
  // Admin opens a panel only admins can use; the translation studio is for
  // admins and the reviewers an admin has added; the site's own labels are for
  // admins and the translator role.
  const links = accountGroup.links.filter((l) => {
    if (l.to === "/admin") return isAdmin;
    if (l.to === "/translate") return isAdmin || isTranslator;
    if (l.to === "/translate/labels") return isAdmin || canEditLabels;
    return true;
  });
  return [...navGroups.map((group) => localize(group, t)), localize({ ...accountGroup, links }, t)];
}