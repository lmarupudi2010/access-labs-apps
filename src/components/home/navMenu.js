// Grouped navigation config for the site header. The header shows five clear
// doors — Stories, Printables, Safety, Nutrition, About — each opening the real
// pages behind it. The advisor pages are not linked anywhere: they stay on disk
// but are effectively unpublished until there are named advisors to list.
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
    label: "Printables",
    links: [
      { label: "Printables", to: "/Catalog/Printables" },
      { label: "Digital Products", to: "/Catalog/Digital" },
      { label: "Shop", to: "/Shop" },
      { label: "Membership", to: "/club" },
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
    { label: "Progress", to: "/Progress" },
    { label: "My Profile", to: "/settings" },
    { label: "Admin", to: "/Admin" },
  ],
};

export function buildNavGroups(isAuthenticated) {
  return isAuthenticated ? [...navGroups, accountGroup] : navGroups;
}