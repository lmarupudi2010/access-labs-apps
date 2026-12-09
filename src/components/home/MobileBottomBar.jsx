import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, BookOpen, Printer, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";

// Phones only: the five doors a thumb reaches without opening the menu. Shown
// below 768px, where the header menu collapses into the hamburger.
export default function MobileBottomBar({ hidden }) {
  const { isAuthenticated } = useAuth();
  const { t } = useSiteLanguage();
  const { pathname } = useLocation();

  const items = [
    { label: "Home", to: "/", icon: Home },
    { label: "Read", to: "/books", icon: BookOpen },
    { label: "Print", to: "/free-unpaid-printables", icon: Printer },
    { label: "Safety", to: "/safety", icon: ShieldCheck },
    { label: "Account", to: isAuthenticated ? "/library" : "/login", icon: User },
  ];

  if (hidden) return null;

  return (
    <nav
      aria-label={t("Main menu")}
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-stretch">
        {items.map(({ label, to, icon: Icon }) => {
          const active = pathname === to;
          return (
            <Link
              key={label}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[56px] py-1.5 text-[11px] font-semibold transition-colors ${
                active ? "text-primary" : "text-foreground/70"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
              {t(label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}