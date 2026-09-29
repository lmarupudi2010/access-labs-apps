import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Menu, X, Search, Lock } from "lucide-react";
import PinGateModal from "@/components/parentzone/PinGateModal";
import { useAuth } from "@/lib/AuthContext";
import { hasText } from "@/lib/homeUtils";
import LanguageDropdown from "@/components/home/LanguageDropdown";

const nav = [
  { label: "Home", to: "/" },
  { label: "Browse", to: "/Browse" },
  { label: "Apps", to: "/Catalog/Apps" },
  { label: "Books", to: "/Catalog/Books" },
  { label: "Read-Along Library", to: "/read-along-library" },
  { label: "Previews", to: "/ReadyBooks" },
  { label: "Digital Products", to: "/Catalog/Digital" },
  { label: "Printables", to: "/Catalog/Printables" },
  { label: "Blogs", to: "/Blogs" },
  { label: "Progress", to: "/Progress" },
  { label: "Story Advisor", to: "/StoryAdvisor" },
  { label: "Printable Advisor", to: "/PrintableAdvisor" },
  { label: "Digital Advisor", to: "/DigitalAdvisor" },
  { label: "Read-Along Companion", to: "/ReadAlongCompanion" },
  { label: "About Author", to: "/About" },
  { label: "Contact", to: "/Contact" },
];

export default function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [pinOpen, setPinOpen] = useState(false);
  const items = isAuthenticated
    ? [...nav.slice(0, 8), { label: "Library", to: "/Library" }, ...nav.slice(8), { label: "My Profile", to: "/settings" }, { label: "Admin", to: "/Admin" }, { label: "Sign out", action: "logout" }]
    : [...nav, { label: "Sign In", to: "/login" }, { label: "Create Account", to: "/register" }];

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

        <nav className="hidden lg:flex items-center gap-7">
          {items.map((n) =>
            n.action === "logout" ? (
              <button key="logout" type="button" onClick={() => logout()} className="text-sm font-medium text-foreground/70 hover:text-primary transition-colors">
                Sign out
              </button>
            ) : (
              <Link key={n.to} to={n.to} className="text-sm font-medium text-foreground/70 hover:text-primary transition-colors">
                {n.label}
              </Link>
            )
          )}
        </nav>

        <form onSubmit={submitSearch} className="hidden md:flex items-center relative w-44 lg:w-56">
          <Search className="w-4 h-4 absolute left-3 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            aria-label="Search books, apps, printables"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-card text-sm outline-none focus:border-primary transition-colors"
          />
        </form>

        <LanguageDropdown />

        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setPinOpen(true)}
            aria-label="Parent Zone"
            className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-foreground hover:bg-muted/70 transition-colors"
          >
            <Lock className="w-5 h-5" />
          </button>
        )}

        <button
          className="lg:hidden w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-foreground"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden glass border-b border-border">
          <div className="container-pad mx-auto max-w-pad py-4 flex flex-col gap-3">
            <form onSubmit={submitSearch} className="flex items-center relative">
              <Search className="w-4 h-4 absolute left-3 text-muted-foreground pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search books, apps, printables…"
                aria-label="Search books, apps, printables"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-border bg-card text-sm outline-none focus:border-primary transition-colors"
              />
            </form>
            <nav className="flex flex-col gap-1">
              {items.map((n) =>
                n.action === "logout" ? (
                  <button key="logout" type="button" onClick={() => { setOpen(false); logout(); }} className="px-3 py-3 rounded-lg text-foreground/80 hover:bg-muted hover:text-primary font-medium text-left">
                    Sign out
                  </button>
                ) : (
                  <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="px-3 py-3 rounded-lg text-foreground/80 hover:bg-muted hover:text-primary font-medium">
                    {n.label}
                  </Link>
                )
              )}
            </nav>
          </div>
        </div>
      )}
      <PinGateModal open={pinOpen} onClose={() => setPinOpen(false)} onSuccess={() => { setPinOpen(false); navigate("/ParentZone"); }} />
    </header>
  );
}