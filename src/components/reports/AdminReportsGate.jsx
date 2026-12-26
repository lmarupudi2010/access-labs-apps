import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import PageLoader from "@/components/layout/PageLoader";

// Content gap reports are internal. A visitor who is not an admin is asked to
// sign in, and a signed-in reader who is not an admin sees no report.
export default function AdminReportsGate({ children }) {
  const { user, isAuthenticated, isLoadingAuth, authChecked } = useAuth();

  if (isLoadingAuth || !authChecked) return <PageLoader />;

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-foreground">Admin sign-in required</h1>
        <p className="mt-3 text-muted-foreground">These reports are for the site admin only.</p>
        <Link
          to="/login?from=/reports/content-gap"
          className="mt-6 inline-flex min-h-[44px] items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-foreground">Admin only</h1>
        <p className="mt-3 text-muted-foreground">This page is not part of the public library.</p>
        <Link to="/" className="mt-6 inline-flex min-h-[44px] items-center font-semibold text-primary">
          Back to the home page
        </Link>
      </div>
    );
  }

  return children;
}
