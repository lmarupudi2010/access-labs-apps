import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";

// Shown instead of any admin screen when the signed-in account is not an admin.
// Nothing behind the admin area is rendered or fetched, so a non-admin never
// sees admin data or a half-loaded panel.
export default function AdminAccessDenied({ seconds }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center container-pad py-16">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 text-center soft-shadow">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert className="h-7 w-7" strokeWidth={1.8} />
        </span>
        <h1 className="mt-5 font-display text-2xl font-extrabold text-foreground">
          Admins only
        </h1>
        <p className="mt-3 text-muted-foreground">
          This area is for the Access Labs team. Your account does not have admin
          access, so there is nothing to show here.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Taking you back to the site in {seconds} {seconds === 1 ? "second" : "seconds"}.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <ArrowLeft className="h-4 w-4" /> Back to the site
        </Link>
      </div>
    </div>
  );
}