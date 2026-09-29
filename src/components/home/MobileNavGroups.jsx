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
                className="px-3 py-2.5 rounded-lg font-medium text-foreground/80 hover:bg-muted hover:text-primary transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      ))}
      <div className="border-t border-border pt-3">
        {isAuthenticated ? (
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-3 py-3 rounded-lg text-left font-medium text-foreground/80 hover:bg-muted hover:text-primary transition-colors"
          >
            Sign out
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <Link
              to="/login"
              onClick={onNavigate}
              className="px-3 py-3 rounded-lg font-medium text-foreground/80 hover:bg-muted hover:text-primary transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              onClick={onNavigate}
              className="px-3 py-3 rounded-lg font-semibold text-center bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Create Account
            </Link>
          </div>
        )}
      </div>
    </nav>
  );
}