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
      { label: "Browse by age", to: "/Browse" },
      { label: "Series", to: "/series" },
      { label: "Read-Along Library", to: "/read-along-library" },
      { label: "Previews", to: "/ReadyBooks" },
    ],
  },
  {
    label: "Learn to Read",
    links: [{ label: "Phonics · ages 3–7", to: "/learn-to-read" }],
  },
  {
    label: "Membership",
    links: [
      { label: "Access Labs Family", to: "/membership" },
      { label: "My account", to: "/account" },
    ],
  },
  {
    label: "Printables",
    links: [
      { label: "Printables", to: "/Catalog/Printables" },
      { label: "Digital Products", to: "/Catalog/Digital" },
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
      { label: "Family apps", to: "/Apps" },
    ],
  },
  {
    label: "About",
    links: [
      { label: "About & Trust", to: "/About" },
      { label: "Parent & Teacher Guides", to: "/guides" },
      { label: "For Schools", to: "/ForSchools" },
      { label: "For schools & teachers", to: "/schools" },
      { label: "Blogs", to: "/Blogs" },
      { label: "Contact", to: "/Contact" },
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

export function buildNavGroups(isAuthenticated, isAdmin = false, isTranslator = false) {
  if (!isAuthenticated) return navGroups;
  // Admin opens a panel only admins can use; the translation studio is for
  // admins and the reviewers an admin has added.
  const links = accountGroup.links.filter((l) => {
    if (l.to === "/Admin") return isAdmin;
    if (l.to === "/Translate") return isAdmin || isTranslator;
    return true;
  });
  return [...navGroups, { ...accountGroup, links }];
}