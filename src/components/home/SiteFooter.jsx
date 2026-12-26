import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { hasText } from "@/lib/homeUtils";
import NewsletterSignup from "@/components/home/NewsletterSignup";
import { openConsentBanner } from "@/lib/consent";
import DataPromise from "@/components/shared/DataPromise";
import { businessLine, missingBusinessDetails } from "@/lib/businessLine";
import { useAuth } from "@/lib/AuthContext";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";
import useAuthorCredit from "@/hooks/useAuthorCredit";
import useCatalogCounts from "@/hooks/useCatalogCounts";
import { TOTA_SERIES_NAME } from "@/lib/totaEditions";
import { showCount } from "@/lib/catalogCounts";
import { BOOK_COUNT_NOTE } from "@/components/shared/BookCountNote";

// Every main page is listed here, plus the legal pages, Contact and
// Accessibility. Nothing in this footer points at a page that is not published.
const columns = [
  {
    title: "Read",
    links: [
      { label: "Stories", to: "/books?format=fiction" },
      { label: "Non-Fiction", to: "/books?category=Non-Fiction" },
      { label: "Collections", to: "/books?category=Bundle%2FCollection" },
      { label: "Coloring books", to: "/books?category=Coloring%20Book&category=Activity%2FWorkbook" },
      { label: "Browse by age", to: "/books#browse-by-age" },
      { label: "Series", to: "/series" },
      { label: TOTA_SERIES_NAME, to: "/series/ask-tota-but-why" },
      { label: "Read-Along Library", to: "/read-along-library" },
      { label: "Learn to Read · ages 3–7", to: "/learn-to-read" },
      { label: "What is Read for Me?", to: "/read-for-me" },
      { label: "Parent & Teacher Guides", to: "/guides" },
      { label: "Adult books", to: "/collections/ages-13-plus" },
    ],
  },
  {
    title: "Printables & Shop",
    links: [
      { label: "Safety sheets & coloring books", to: "/printable-library" },
      { label: "Printables", to: "/catalog/printables" },
      { label: "Digital Products", to: "/catalog/digital" },
      { label: "Shop", to: "/shop" },
      { label: "Membership & plans", to: "/membership" },
      { label: "Family apps – coming soon", to: "/apps" },
    ],
  },
  {
    title: "Family life",
    links: [
      { label: "Safety", to: "/safety" },
      { label: "Safety Sheets", to: "/safety-printables" },
      { label: "Emergency Contact Lists", to: "/emergency-contacts" },
      { label: "Nutrition", to: "/nutrition" },
      { label: "Blogs", to: "/blogs" },
      { label: "For teachers & classrooms", to: "/teachers" },
    ],
  },
  {
    title: "About & legal",
    links: [
      { label: "About & Trust", to: "/about" },
      { label: "FAQ", to: "/faq" },
      { label: "Contact", to: "/contact" },
      { label: "Accessibility", to: "/accessibility" },
      { label: "Privacy Policy", to: "/privacy" },
      { label: "Terms of Use", to: "/terms" },
      { label: "Refund Policy", to: "/refund" },
    ],
  },
];

export default function SiteFooter({ setting }) {
  const s = setting || {};
  const { user } = useAuth();
  const { t } = useSiteLanguage();
  const isAdmin = user?.role === "admin";
  const missing = missingBusinessDetails(s);
  // The credit names the authors the published catalogue actually credits. The
  // sentence itself stays translated; only the name in it is replaced.
  const authorCredit = useAuthorCredit();
  // The one live book total, read from the catalogue itself and kept for five
  // minutes, so the footer can quote the same number the library shows without
  // asking the server again on every page.
  const { counts } = useCatalogCounts({ staleTime: 5 * 60 * 1000 });
  const copyright = authorCredit
    ? t("© 2026 Access Labs Apps. Stories by Rao Marupudi.").replace("Rao Marupudi", authorCredit)
    : t("© 2026 Access Labs Apps.");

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
            <NewsletterSignup />
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="font-bold text-background mb-4">{t(col.title)}</h4>
              <ul className="space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-sm text-background/70 hover:text-accent transition-colors">
                      {t(l.label)}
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
                      {t("Cookie settings")}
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
            <Link to="/contact" className="text-background underline underline-offset-2 hover:text-accent">
              Contact
            </Link>{" "}
            and{" "}
            <Link to="/accessibility" className="text-background underline underline-offset-2 hover:text-accent">
              Accessibility
            </Link>{" "}
            statements.
          </p>
          {/* The business line ends every page: a contact line with the one email
              address, plus a city only when an admin has supplied one. No social
              links (none exist), no phone number, no invented postal address. */}
          {counts?.books != null && (
            <p>
              <span className="font-bold text-background">{showCount(counts.books)} books</span> —{" "}
              {BOOK_COUNT_NOTE}
            </p>
          )}
          <p>{businessLine(s)}</p>
          {isAdmin && missing.length > 0 && (
            <p className="text-xs text-background/40">
              TO CONFIRM (admins only): {missing.join(" and ")} missing — add it in Admin → Site.
              It stays hidden from visitors until then.
            </p>
          )}
          <p>{copyright}</p>
        </div>
      </div>
    </footer>
  );
}