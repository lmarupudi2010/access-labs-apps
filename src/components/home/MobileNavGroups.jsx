import React from "react";
import { Link } from "react-router-dom";

// Mobile menu: the same groups as the desktop dropdowns, listed under small
// section labels so the long link list stays scannable.
export default function MobileNavGroups({ groups, isAuthenticated, onNavigate, onLogout }) {
  return (
    <nav className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {group.label}
          </p>
          <div className="flex flex-col">
            {group.links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={onNavigate}
                className="flex items-center min-h-14 px-4 py-3.5 rounded-xl text-lg font-semibold text-foreground hover:bg-muted hover:text-primary transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      ))}

      {/* Shop and checkout live behind the cart icon on the header; the panel
          repeats the shop door so the menu still reaches it. */}
      <div>
        <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Shop
        </p>
        <div className="flex flex-col">
          <Link
            to="/Shop"
            onClick={onNavigate}
            className="flex items-center min-h-14 px-4 py-3.5 rounded-xl text-lg font-semibold text-foreground hover:bg-muted hover:text-primary transition-colors"
          >
            Shop &amp; checkout
          </Link>
        </div>
      </div>
      <div className="border-t border-border pt-3">
        {isAuthenticated ? (
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center w-full min-h-14 px-4 py-3.5 rounded-xl text-left text-lg font-semibold text-foreground hover:bg-muted hover:text-primary transition-colors"
          >
            Sign out
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <Link
              to="/login"
              onClick={onNavigate}
              className="flex items-center justify-center min-h-14 px-4 py-3.5 rounded-xl text-lg font-semibold text-foreground hover:bg-muted hover:text-primary transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              onClick={onNavigate}
              className="flex items-center justify-center min-h-14 px-4 py-3.5 rounded-xl text-lg font-semibold text-center bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Create Account
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}