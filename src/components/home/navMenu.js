// Grouped navigation config for the site header. Every destination that used to
// sit in the flat row is preserved here — grouped into a few clear menus.

export const navGroups = [
  {
    label: "Explore",
    links: [
      { label: "Library", to: "/books" },
      { label: "Browse Everything", to: "/Browse" },
      { label: "Apps", to: "/Catalog/Apps" },
      { label: "Books", to: "/Catalog/Books" },
      { label: "Read-Along Library", to: "/read-along-library" },
      { label: "Previews", to: "/ReadyBooks" },
      { label: "Series", to: "/series" },
    ],
  },
  {
    label: "Shop",
    links: [
      { label: "Shop", to: "/Shop" },
      { label: "Membership", to: "/club" },
      { label: "Printables", to: "/Catalog/Printables" },
      { label: "Digital Products", to: "/Catalog/Digital" },
    ],
  },
  {
    label: "Advisors",
    links: [
      { label: "Story Advisor", to: "/StoryAdvisor" },
      { label: "Printable Advisor", to: "/PrintableAdvisor" },
      { label: "Digital Advisor", to: "/DigitalAdvisor" },
      { label: "Read-Along Companion", to: "/ReadAlongCompanion" },
    ],
  },
  {
    label: "Learn",
    links: [
      { label: "Parent & Teacher Guides", to: "/guides" },
      { label: "For Schools", to: "/ForSchools" },
      { label: "Family Safety Corner", to: "/safety" },
      { label: "Emergency Contact Lists", to: "/emergency-contacts" },
      { label: "Nutrition Corner", to: "/nutrition" },
      { label: "Blogs", to: "/Blogs" },
      { label: "About & Trust", to: "/About" },
      { label: "Contact", to: "/Contact" },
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