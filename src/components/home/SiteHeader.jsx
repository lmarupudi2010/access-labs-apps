import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Menu, X, Search, Lock, ShoppingCart } from "lucide-react";
import PinGateModal from "@/components/parentzone/PinGateModal";
import { useAuth } from "@/lib/AuthContext";
import { hasText } from "@/lib/homeUtils";
import NavDropdown from "@/components/home/NavDropdown";
import MobileNavGroups from "@/components/home/MobileNavGroups";
import { buildNavGroups } from "@/components/home/navMenu";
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
  const groups = buildNavGroups(isAuthenticated, user?.role === "admin", user?.translator === true, t);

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
      <div className="container-pad mx-auto max-w-pad flex items-center justify-between h-16 md:h-20">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <span className="w-9 h-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" strokeWidth={2} />
          </span>
          <span className="font-extrabold tracking-tight text-foreground text-lg">
            Access Labs <span className="text-primary">Apps</span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-5 lg:ml-8">
          {groups.map((group) => (
            <NavDropdown key={group.label} group={group} />
          ))}
          <LanguageSwitcher />
          {isAuthenticated ? (
            <button type="button" onClick={() => logout()} className="text-sm font-medium text-foreground/70 hover:text-primary transition-colors">
              {t("Sign out")}
            </button>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-foreground/70 hover:text-primary transition-colors">
                {t("Sign In")}
              </Link>
              <Link to="/register" className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                {t("Create Account")}
              </Link>
            </>
          )}
        </nav>

        <PreviewModeToggle />

        <form onSubmit={submitSearch} className="hidden md:flex items-center relative w-40">
          <Search className="w-4 h-4 absolute left-3 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search…")}
            aria-label={t("Search books, apps, printables")}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-card text-sm outline-none focus:border-primary transition-colors"
          />
        </form>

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
            className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-foreground hover:bg-muted/70 transition-colors"
          >
            <Lock className="w-5 h-5" />
          </button>
        )}

        <button
          className="lg:hidden w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-foreground"
          onClick={() => setOpen((v) => !v)}
          aria-label={t("Toggle menu")}
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <PreviewBanner />

      {open && (
        <div className="lg:hidden absolute inset-x-0 top-full z-40 h-[calc(100dvh-4rem)] md:h-[calc(100dvh-5rem)] bg-background border-t border-border overflow-y-auto overscroll-contain">
          <div className="container-pad mx-auto max-w-pad py-4 pb-10 flex flex-col gap-4">
            <LanguagePills />
            <form onSubmit={submitSearch} className="flex items-center relative">
              <Search className="w-4 h-4 absolute left-3 text-muted-foreground pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Search books, apps, printables…")}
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
      <PinGateModal open={pinOpen} onClose={() => setPinOpen(false)} onSuccess={() => { setPinOpen(false); navigate("/ParentZone"); }} />
    </header>
  );
}