// Grouped navigation config for the shared desktop and mobile menu:
// Home, Search, FAQ, New, Read, Stories, Non-Fiction, Bookshelf, Print,
// Family Safety, For Teachers, Blog, Pricing.
// Shop and checkout sit behind the header's cart icon, never in the menu, and
// About, Contact and Accessibility live in the footer only. The advisor pages
// are not linked anywhere: they stay on disk but are unpublished.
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
  // Search, FAQ, and New sit on the bar itself. They used to be buried
  // inside the Read menu.
  { label: "Search", to: "/search" },
  { label: "FAQ", to: "/faq" },
  { label: "New", to: "/books?sort=newest" },
  {
    label: "Read",
    // A search door at the top of the Read panel: one click, and the search page
    // opens with its field ready for a title, an author, a genre or an age.
    search: { to: "/search", label: "Search books", hint: "title, author, genre or age" },
    columns: [
      {
        title: "By age",
        ageThemes: true,
        links: [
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
          { label: "Free half stories", to: "/books?price=free" },
          { label: "Newest books", to: "/books?sort=newest" },
          { label: "Bedtime", to: "/books?theme=bedtime" },
          { label: "What is Read for Me?", to: "/read-for-me" },
        ],
      },
    ],
  },
  {
    label: "Stories",
    columns: [
      {
        title: "By age",
        links: [
          { label: "Ages 0–3", to: "/books?format=fiction&storyAge=0-3" },
          { label: "Ages 3–5", to: "/books?format=fiction&storyAge=3-5" },
          { label: "Ages 5–7", to: "/books?format=fiction&storyAge=5-7" },
          { label: "Ages 7–10", to: "/books?format=fiction&storyAge=7-10" },
        ],
      },
      {
        title: "Storybooks or collections",
        links: [
          { label: "All stories", to: "/books?format=fiction" },
          { label: "Storybooks", to: "/books?format=fiction&category=Storybook" },
          { label: "Story collections", to: "/books?format=fiction&category=Bundle%2FCollection" },
        ],
      },
    ],
  },
  { label: "Collections", to: "/books?category=Bundle%2FCollection" },
  {
    label: "Non-Fiction",
    columns: [
      {
        title: "By age",
        links: [
          { label: "Ages 0–3", to: "/books?category=Non-Fiction&nfAge=0-3" },
          { label: "Ages 3–5", to: "/books?category=Non-Fiction&nfAge=3-5" },
          { label: "Ages 5–7", to: "/books?category=Non-Fiction&nfAge=5-7" },
          { label: "Ages 7–10", to: "/books?category=Non-Fiction&nfAge=7-10" },
        ],
      },
      {
        title: "By topic",
        links: [
          { label: "All non-fiction", to: "/books?category=Non-Fiction" },
          { label: "Science", to: "/books?category=Non-Fiction&topic=science" },
          { label: "History", to: "/books?category=Non-Fiction&topic=history" },
          { label: "Animals", to: "/books?category=Non-Fiction&topic=animals" },
          { label: "Life skills", to: "/books?category=Non-Fiction&topic=life-skills" },
        ],
      },
    ],
  },
  {
    // The reader's own shelf: every book they have started, and the page they
    // left it on. A plain link, like Pricing.
    label: "Bookshelf",
    to: "/my-library",
  },
  {
    label: "Print",
    links: [
      { label: "Free printables", to: "/free-printables" },
      { label: "Coloring packs", to: "/catalog/digital?category=Coloring%20Book" },
      { label: "Activity packs & planners", to: "/catalog/digital?category=Printable" },
      { label: "Bundles", to: "/catalog/digital?category=Bundle" },
    ],
  },
  {
    label: "Family Safety",
    links: [
      { label: "Safety Corner", to: "/safety" },
      { label: "Safety sheets", to: "/safety-printables" },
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
  // Blog is its own door on the bar, not a link inside For Teachers.
  { label: "Blog", to: "/blogs" },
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