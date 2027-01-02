import { AGE_THEME_SETS } from "@/lib/bookFilters";

// Grouped navigation: six top items — Books, Printables, Safety, For Teachers,
// Pricing, My Account. Blog and FAQ live in the footer. Bookshelf lives under
// My Account. Old addresses still open the same pages.
export const navGroups = [
  {
    label: "Books",
    search: { label: "Search books" },
    columns: [
      {
        title: "By age",
        ageThemes: true,
        links: [
          { label: "Children's shelf, ages 3–12", to: "/childrens-books" },
          { label: "Ages 3–5", to: "/books?age=3-5" },
          { label: "Ages 6–8", to: "/books?age=6-8" },
          { label: "Ages 9–12", to: "/books?age=9-12" },
          { label: "Teens", to: "/books?age=13%2B" },
          { label: "Adults", to: "/collections/ages-13-plus" },
        ],
      },
      {
        title: "Start here",
        links: AGE_THEME_SETS.map((set) => ({
          label: set.label,
          to: `/books?ageTheme=${encodeURIComponent(set.id)}`,
        })),
      },
      {
        title: "Shelves",
        links: [
          { label: "Stories", to: "/books?format=fiction" },
          { label: "Picture Books", to: "/picture-books" },
          { label: "Chapter Books", to: "/books?category=Chapter%20Book" },
          { label: "Non-Fiction", to: "/books?category=Non-Fiction" },
          { label: "Coloring", to: "/books?category=Coloring%20Book&category=Activity%2FWorkbook" },
          { label: "Series", to: "/series" },
          { label: "New", to: "/books?sort=newest" },
        ],
      },
    ],
  },
  {
    label: "Printables",
    links: [
      { label: "Free", to: "/free-printables" },
      { label: "Paid", to: "/paid-printables" },
      { label: "Activity Packs", to: "/activity-packs" },
      { label: "Coloring", to: "/printable-library" },
      { label: "Digital Products", to: "/catalog/digital" },
    ],
  },
  {
    label: "Safety",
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
    label: "For Teachers",
    links: [
      { label: "Teachers hub & classroom licence", to: "/teachers" },
      { label: "Parent & teacher guides", to: "/guides" },
    ],
  },
  { label: "Pricing", to: "/membership" },
];

export const accountGroup = {
  label: "My Account",
  links: [
    { label: "Bookshelf", to: "/my-library" },
    { label: "My Library", to: "/library" },
    { label: "Billing", to: "/account" },
    { label: "Progress", to: "/progress" },
    { label: "Teacher dashboard", to: "/teacher" },
    { label: "My Profile", to: "/settings" },
    { label: "Translation studio", to: "/translate" },
    { label: "Site labels", to: "/translate/labels" },
    { label: "Admin", to: "/admin" },
    { label: "Sign out", action: "logout" },
  ],
};

const signedOutAccount = {
  label: "My Account",
  links: [
    { label: "Sign in", to: "/login" },
    { label: "Create an account", to: "/register" },
    { label: "Bookshelf", to: "/my-library" },
  ],
};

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
  const base = navGroups.map((group) => localize(group, t));
  if (!isAuthenticated) return [...base, localize(signedOutAccount, t)];
  const links = accountGroup.links.filter((l) => {
    if (l.to === "/admin") return isAdmin;
    if (l.to === "/translate") return isAdmin || isTranslator;
    if (l.to === "/translate/labels") return isAdmin || canEditLabels;
    return true;
  });
  return [...base, localize({ ...accountGroup, links }, t)];
}
