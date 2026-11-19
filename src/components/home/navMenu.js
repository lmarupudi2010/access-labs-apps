// Grouped navigation config for the site header. The header shows five clear
// doors — Stories, Printables, Safety, Nutrition, About — each opening the real
// pages behind it. Shop and checkout sit behind the header's cart icon, not in
// the menu, and Membership joins the menu once it goes live. The advisor pages
// are not linked anywhere: they stay on disk but are unpublished until there
// are named advisors to list.
export const navGroups = [
  {
    label: "Stories",
    links: [
      { label: "Start reading", to: "/books" },
      { label: "Browse by age", to: "/books#browse-by-age" },
      { label: "Series", to: "/series" },
      { label: "Read-Along Library", to: "/read-along-library" },
      { label: "Previews", to: "/ReadyBooks" },
      { label: "Learn to Read · ages 3–7", to: "/learn-to-read" },
    ],
  },
  {
    label: "Printables",
    links: [
      { label: "Printables", to: "/catalog/printables" },
      { label: "Free Printables", to: "/free-printables" },
      { label: "Digital Products", to: "/catalog/digital" },
    ],
  },
  {
    label: "Safety",
    links: [
      { label: "Family Safety Corner", to: "/safety" },
      { label: "Safety Sheets", to: "/safety-printables" },
      { label: "Emergency Contact Lists", to: "/emergency-contacts" },
    ],
  },
  {
    label: "Nutrition",
    links: [
      { label: "Nutrition Corner", to: "/nutrition" },
      { label: "Family apps", to: "/apps" },
    ],
  },
  {
    label: "About",
    links: [
      { label: "About & Trust", to: "/about" },
      { label: "Membership & plans", to: "/membership" },
      { label: "Parent & Teacher Guides", to: "/guides" },
      { label: "Schools & teachers", to: "/schools" },
      { label: "Blogs", to: "/blogs" },
      { label: "Contact", to: "/contact" },
      { label: "Accessibility", to: "/accessibility" },
    ],
  },
];

export const accountGroup = {
  label: "My Account",
  links: [
    { label: "Library", to: "/Library" },
    { label: "Membership", to: "/account" },
    { label: "Progress", to: "/Progress" },
    { label: "Teacher dashboard", to: "/Teacher" },
    { label: "My Profile", to: "/settings" },
    { label: "Translation studio", to: "/Translate" },
    { label: "Admin", to: "/Admin" },
  ],
};

// `t` translates a group's heading and its link labels into the language the
// visitor chose; untouched strings come back in English.
function localize(group, t) {
  return {
    ...group,
    label: t(group.label),
    links: group.links.map((link) => ({ ...link, label: t(link.label) })),
  };
}

export function buildNavGroups(
  isAuthenticated,
  isAdmin = false,
  isTranslator = false,
  t = (text) => text
) {
  if (!isAuthenticated) return navGroups.map((group) => localize(group, t));
  // Admin opens a panel only admins can use; the translation studio is for
  // admins and the reviewers an admin has added.
  const links = accountGroup.links.filter((l) => {
    if (l.to === "/Admin") return isAdmin;
    if (l.to === "/Translate") return isAdmin || isTranslator;
    return true;
  });
  return [...navGroups.map((group) => localize(group, t)), localize({ ...accountGroup, links }, t)];
}