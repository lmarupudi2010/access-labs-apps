import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Facebook, Instagram, Linkedin, Youtube } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import NewsletterSignup from "@/components/home/NewsletterSignup";

// Footer columns mirror the header nav groups (Explore / Shop / Learn) so the
// same destinations are reachable from both chrome bars. Legal stays its own column.
const columns = [
  {
    title: "Explore",
    links: [
      { label: "Library", to: "/books" },
      { label: "Browse Everything", to: "/Browse" },
      { label: "Apps", to: "/Catalog/Apps" },
      { label: "Books", to: "/Catalog/Books" },
      { label: "Read-Along Library", to: "/read-along-library" },
    ],
  },
  {
    title: "Shop",
    links: [
      { label: "Shop", to: "/Shop" },
      { label: "Printables", to: "/Catalog/Printables" },
      { label: "Digital Products", to: "/Catalog/Digital" },
    ],
  },
  {
    title: "Learn",
    links: [
      { label: "Parent & Teacher Guides", to: "/guides" },
      { label: "Story Advisor", to: "/StoryAdvisor" },
      { label: "Printable Advisor", to: "/PrintableAdvisor" },
      { label: "Digital Advisor", to: "/DigitalAdvisor" },
      { label: "Read-Along Companion", to: "/ReadAlongCompanion" },
      { label: "Family Safety Corner", to: "/safety" },
      { label: "Nutrition Corner", to: "/nutrition" },
      { label: "Blogs", to: "/Blogs" },
      { label: "About & Trust", to: "/About" },
      { label: "Contact", to: "/Contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Terms of Use", to: "/terms" },
      { label: "Refund Policy", to: "/refund" },
    ],
  },
];

function socials(setting) {
  return [
    { url: setting?.facebookUrl, Icon: Facebook, label: "Facebook" },
    { url: setting?.instagramUrl, Icon: Instagram, label: "Instagram" },
    { url: setting?.linkedinUrl, Icon: Linkedin, label: "LinkedIn" },
    { url: setting?.youtubeUrl, Icon: Youtube, label: "YouTube" },
  ].filter((s) => hasText(s.url));
}

export default function SiteFooter({ setting }) {
  const s = setting || {};
  return (
    <footer className="bg-foreground text-background">
      <div className="container-pad mx-auto max-w-pad py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5 mb-4">
              <span className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" strokeWidth={2} />
              </span>
              <span className="font-extrabold text-lg">Access Labs Apps</span>
            </div>
            {hasText(s.footerBlurb) ? (
              <p className="text-background/70 leading-relaxed max-w-sm">{s.footerBlurb}</p>
            ) : (
              <p className="text-background/40">—</p>
            )}
            {socials(s).length > 0 && (
              <div className="mt-5 flex items-center gap-3">
                {socials(s).map(({ url, Icon, label }) => (
                  <a
                    key={label}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="w-10 h-10 rounded-xl bg-background/10 flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors"
                  >
                    <Icon className="w-5 h-5" strokeWidth={2} />
                  </a>
                ))}
              </div>
            )}
            <NewsletterSignup />
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="font-bold text-background mb-4">{col.title}</h4>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-sm text-background/70 hover:text-accent transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 pt-6 border-t border-background/15 flex flex-col md:flex-row items-center justify-between gap-3 text-sm text-background/60">
          <p>© {new Date().getFullYear()} Access Labs Apps. All rights reserved.</p>
          <p>Made for everyday family life.</p>
        </div>
      </div>
    </footer>
  );
}