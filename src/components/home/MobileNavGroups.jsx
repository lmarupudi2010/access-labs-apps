import React from "react";
import { Link, useNavigate } from "react-router-dom";
import AgeThemeSelect from "@/components/books/AgeThemeSelect";
import { Search } from "lucide-react";
import { useSiteLanguage } from "@/components/i18n/SiteLanguageProvider";

// Mobile menu: the same groups as the desktop dropdowns, listed under small
// section labels so the long link list stays scannable. The wide Read panel's
// columns become sub-headings here, and a group's plain link (Pricing) shows
// as a single row. Sign out is drawn once, at the bottom.
export default function MobileNavGroups({ groups, isAuthenticated, onNavigate, onLogout }) {
  const { t } = useSiteLanguage();
  const navigate = useNavigate();
  const row =
    "flex items-center min-h-14 px-4 py-3.5 rounded-xl text-lg font-semibold text-foreground hover:bg-muted hover:text-primary transition-colors";

  return (
    <nav className="flex flex-col gap-4">
      {groups.map((group) => {
        // A plain link (Pricing) is a single row. Printing a section heading
        // above it would repeat the same word twice in the list.
        const isPlainLink = group.to && !group.links && !group.columns;
        return (
        <div key={group.label}>
          {!isPlainLink && (
            <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </p>
          )}

          {isPlainLink && (
            <Link to={group.to} onClick={onNavigate} className={row}>
              {group.label}
            </Link>
          )}

          {group.search && (
            <Link
              to={group.search.to}
              onClick={onNavigate}
              className={`${row} gap-2 border border-border bg-muted/50`}
            >
              <Search className="w-5 h-5 text-primary" />
              {t(group.search.label)}
            </Link>
          )}

          {group.columns &&
            group.columns.map((column) => (
              <div key={column.title} className="mb-1">
                <p className="px-4 pb-0.5 text-xs font-semibold text-muted-foreground">
                  {column.title}
                </p>
                <div className="flex flex-col">
                  {column.links.map((link) => (
                    <Link key={link.to} to={link.to} onClick={onNavigate} className={row}>
                      {link.label}
                    </Link>
                  ))}
                </div>
                {column.ageThemes && (
                  <div className="px-4 pt-1 pb-2">
                    <AgeThemeSelect
                      id="read-menu-age-theme-mobile"
                      onChange={(id) => {
                        navigate(id ? `/books?ageTheme=${encodeURIComponent(id)}` : "/books");
                        onNavigate();
                      }}
                    />
                  </div>
                )}
              </div>
            ))}

          {group.links && (
            <div className="flex flex-col">
              {group.links
                .filter((link) => link.action !== "logout")
                .map((link) => (
                  <Link key={link.to} to={link.to} onClick={onNavigate} className={row}>
                    {link.label}
                  </Link>
                ))}
            </div>
          )}
        </div>
        );
      })}

      {/* Shop and checkout live behind the cart icon on the header; the panel
          repeats the shop door so the menu still reaches it. */}
      <div>
        <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t("Shop")}
        </p>
        <div className="flex flex-col">
          <Link to="/shop" onClick={onNavigate} className={row}>
            {t("Shop and checkout")}
          </Link>
        </div>
      </div>
      <div className="border-t border-border pt-3">
        {isAuthenticated ? (
          <button
            type="button"
            onClick={onLogout}
            className={`${row} w-full text-left`}
          >
            {t("Sign out")}
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <Link to="/login" onClick={onNavigate} className={`${row} justify-center`}>
              {t("Sign in")}
            </Link>
            <Link
              to="/register"
              onClick={onNavigate}
              className="flex items-center justify-center min-h-14 px-4 py-3.5 rounded-xl text-lg font-semibold text-center bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              {t("Start free")}
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}