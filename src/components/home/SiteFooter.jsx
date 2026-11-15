import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import NewsletterSignup from "@/components/home/NewsletterSignup";
import { openConsentBanner } from "@/lib/consent";
import DataPromise from "@/components/shared/DataPromise";

// Every main page is listed here, plus the legal pages, Contact and
// Accessibility. Nothing in this footer points at a page that is not published.
const columns = [
  {
    title: "Read",
    links: [
      { label: "Stories", to: "/books" },
      { label: "Browse by age", to: "/Browse" },
      { label: "Series", to: "/series" },
      { label: "Read-Along Library", to: "/read-along-library" },
      { label: "Previews", to: "/ReadyBooks" },
      { label: "Learn to Read · ages 3–7", to: "/learn-to-read" },
      { label: "Parent & Teacher Guides", to: "/guides" },
    ],
  },
  {
    title: "Printables & Shop",
    links: [
      { label: "Printables", to: "/Catalog/Printables" },
      { label: "Digital Products", to: "/Catalog/Digital" },
      { label: "Shop", to: "/Shop" },
      { label: "Membership & plans", to: "/membership" },
      { label: "Family apps", to: "/Apps" },
    ],
  },
  {
    title: "Family life",
    links: [
      { label: "Safety", to: "/safety" },
      { label: "Safety Sheets", to: "/safety-printables" },
      { label: "Emergency Contact Lists", to: "/emergency-contacts" },
      { label: "Nutrition", to: "/nutrition" },
      { label: "Blogs", to: "/Blogs" },
      { label: "For Schools", to: "/ForSchools" },
      { label: "Schools & teachers", to: "/schools" },
    ],
  },
  {
    title: "About & legal",
    links: [
      { label: "About & Trust", to: "/About" },
      { label: "Contact", to: "/Contact" },
      { label: "Accessibility", to: "/accessibility" },
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Terms of Use", to: "/terms" },
      { label: "Refund Policy", to: "/refund" },
    ],
  },
];

export default function SiteFooter({ setting }) {
  const s = setting || {};
  const contactBits = [
    hasText(s.contactLocation) ? s.contactLocation : null,
    hasText(s.contactEmail) ? s.contactEmail : null,
  ].filter(Boolean);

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
            {contactBits.length > 0 && (
              <p className="mt-4 text-sm text-background/70">
                {contactBits.join(" · ")}
              </p>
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
                {col.title === "About & legal" && (
                  <li>
                    <button
                      type="button"
                      onClick={openConsentBanner}
                      className="text-sm text-background/70 hover:text-accent transition-colors"
                    >
                      Cookie settings
                    </button>
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 pt-6 border-t border-background/15 space-y-4 text-sm text-background/60">
          <p className="max-w-2xl">
            <DataPromise linkClassName="text-background underline underline-offset-2 hover:text-accent" />{" "}
            A child profile holds only a nickname, an avatar and an age band chosen by a parent. Read
            our{" "}
            <Link to="/terms" className="text-background underline underline-offset-2 hover:text-accent">
              Terms of Use
            </Link>
            ,{" "}
            <Link to="/Contact" className="text-background underline underline-offset-2 hover:text-accent">
              Contact
            </Link>{" "}
            and{" "}
            <Link to="/accessibility" className="text-background underline underline-offset-2 hover:text-accent">
              Accessibility
            </Link>{" "}
            statements.
          </p>
          {/* TO CONFIRM: the business city. Nothing is guessed here — the line
              prints the location only once an admin saves it in Admin > Site. */}
          <p>
            Access Labs Apps
            {hasText(s.contactLocation) ? ` · ${s.contactLocation}` : " · CITY — TO CONFIRM"}
            {hasText(s.contactEmail) ? ` · ${s.contactEmail}` : " · EMAIL — TO CONFIRM"}
          </p>
          <div className="flex flex-col md:flex-row items-center justify-between gap-3">
            <p>© {new Date().getFullYear()} Access Labs Apps. Stories by Rao Marupudi and Namu Marupudi.</p>
            <p>Made for everyday family life.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}