import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Menu, X, Search, Lock, ShoppingCart } from "lucide-react";
import PinGateModal from "@/components/parentzone/PinGateModal";
import { useAuth } from "@/lib/AuthContext";
import { hasText } from "@/lib/homeUtils";
import NavDropdown from "@/components/home/NavDropdown";
import MobileNavGroups from "@/components/home/MobileNavGroups";
import MobileBottomBar from "@/components/home/MobileBottomBar";
import { buildNavGroups } from "@/components/home/navMenu";
import { withCategoryNav } from "@/lib/categoryBrowse";
import PreviewModeToggle, { PreviewBanner } from "@/components/admin/PreviewModeToggle";
import LanguageSwitcher from "@/components/site/LanguageSwitcher";
import LanguagePills from "@/components/site/LanguagePills";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";

export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [pinOpen, setPinOpen] = useState(false);
  const { t } = useSiteLanguage();
  const groups = withCategoryNav(
    buildNavGroups(
      isAuthenticated,
      user?.role === "admin",
      user?.translator === true,
      user?.role === "admin" || user?.role === "translator" || user?.translator === true,
      t
    ),
    t
  );

  const submitSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!hasText(q)) return;
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled ? "glass border-b border-border/70 shadow-sm" : "bg-background"
      }`}
    >
      <div className="container-pad mx-auto max-w-pad flex items-center justify-between gap-3 h-16 md:h-auto md:min-h-20 md:flex-wrap md:py-3 md:gap-y-1">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <span className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" strokeWidth={2} />
          </span>
          {/* The wordmark returns as soon as there is room for it. */}
          <span className="hidden lg:inline font-extrabold tracking-tight text-foreground text-lg">
            Access Labs <span className="text-primary">Apps</span>
          </span>
        </Link>

        {/* Give the full menu its own row so every top-level link stays visible.
            Below 768px, the same links appear in the mobile menu. */}
        <nav className="hidden md:flex md:order-last md:w-full flex-wrap items-center justify-center gap-1 lg:gap-4">
          {groups.map((group) =>
            group.to && !group.links && !group.columns ? (
              <Link
                key={group.label}
                to={group.to}
                className="inline-flex items-center min-h-[44px] px-1 rounded-lg text-[13px] lg:text-sm font-medium whitespace-nowrap text-foreground/70 hover:text-primary transition-colors"
              >
                {group.label}
              </Link>
            ) : (
              <NavDropdown key={group.label} group={group} />
            )
          )}
        </nav>

        <div className="flex items-center gap-2 lg:gap-2.5 shrink-0">
          <PreviewModeToggle />

          <form onSubmit={submitSearch} className="hidden lg:flex items-center relative w-52">
            <Search className="w-5 h-5 absolute left-3 text-muted-foreground pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search.")}
              aria-label={t("Search books, apps, printables")}
              className="w-full h-11 pl-10 pr-3 rounded-lg border border-border bg-card text-sm font-medium outline-none focus:border-primary transition-colors"
            />
          </form>

          {/* Tablet: the search box becomes its own door, the same height as the nav links. */}
          <Link
            to="/search"
            aria-label={t("Search")}
            className="hidden md:flex lg:hidden w-11 h-11 rounded-xl bg-muted items-center justify-center text-foreground hover:bg-muted/70 transition-colors"
          >
            <Search className="w-5 h-5" strokeWidth={1.9} />
          </Link>

          <LanguageSwitcher />

          {/* Signed-in readers get "My Account" (inside the menu) in place of
              both of these. Start free is the header's only filled button. */}
          {!isAuthenticated && (
            <>
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center min-h-[44px] px-1 text-sm font-medium text-foreground/70 hover:text-primary transition-colors"
              >
                {t("Sign in")}
              </Link>
              <Link
                to="/register"
                className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-lg text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors whitespace-nowrap"
              >
                {t("Start free")}
              </Link>
            </>
          )}

          {/* Shop and checkout sit behind this cart icon, never in the menu. It is
              reachable by keyboard and shows a focus ring like every other control. */}
          <Link
            to="/shop"
            aria-label={t("Shop and checkout")}
            title={t("Shop and checkout")}
            className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-foreground hover:bg-muted/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <ShoppingCart className="w-5 h-5" />
          </Link>

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => setPinOpen(true)}
              aria-label={t("Parent Zone")}
              className="hidden md:flex w-10 h-10 rounded-xl bg-muted items-center justify-center text-foreground hover:bg-muted/70 transition-colors"
            >
              <Lock className="w-5 h-5" />
            </button>
          )}

          <button
            className="md:hidden w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-foreground"
            onClick={() => setOpen((v) => !v)}
            aria-label={t("Toggle menu")}
            aria-expanded={open}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <PreviewBanner />

      {open && (
        <div className="md:hidden absolute inset-x-0 top-full z-40 h-[calc(100dvh-4rem)] bg-background border-t border-border overflow-y-auto overscroll-contain">
          <div className="container-pad mx-auto max-w-pad py-4 pb-24 flex flex-col gap-4">
            <LanguagePills />
            <form onSubmit={submitSearch} className="flex items-center relative">
              <Search className="w-4 h-4 absolute left-3 text-muted-foreground pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search books, apps, printables.")}
                aria-label={t("Search books, apps, printables")}
                className="w-full h-12 pl-9 pr-3 rounded-xl border border-border bg-card text-base outline-none focus:border-primary transition-colors"
              />
            </form>
            <MobileNavGroups
              groups={groups}
              isAuthenticated={isAuthenticated}
              onNavigate={() => setOpen(false)}
              onLogout={() => { setOpen(false); logout(); }}
            />
          </div>
        </div>
      )}

      <MobileBottomBar hidden={open} />

      <PinGateModal open={pinOpen} onClose={() => setPinOpen(false)} onSuccess={() => { setPinOpen(false); navigate("/parentzone"); }} />
    </header>
  );
}