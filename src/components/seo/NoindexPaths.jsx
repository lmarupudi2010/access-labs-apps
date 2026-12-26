import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { applyNoindex, applySeo } from "@/lib/seo";

// Pages that are for people, not search results: signing in, paying, and every
// screen behind the sign-in gate. Each one gets a title of its own and
// "noindex, follow" while it is open, and goes back to normal indexing when the
// visitor moves on. Pages that set their own metadata (the teacher dashboard,
// the translation studio, the sick-day planner) are left to themselves.
const EXACT = {
  "/login": "Sign in",
  "/register": "Create an account",
  "/forgot-password": "Reset your password",
  "/reset-password": "Choose a new password",
  "/mfa": "Two-factor authentication",
  "/checkout": "Checkout",
  "/redeem": "Redeem a code",
  "/confirm-subscription": "Confirm your subscription",
  "/unsubscribe": "Email preferences",
  "/account": "Billing and account",
  "/library": "My library",
  "/progress": "Reading progress",
  "/settings": "My profile",
  "/onboarding": "Set up your family",
  "/dashboard": "Family dashboard",
  "/parentzone": "Parent Zone",
  "/readingschedule": "Reading schedule",
  "/storybooks": "Storybooks",
  "/addstorybook": "Add a storybook",
  "/readalongcompanion": "Read-along companion",
  "/health-guide": "Health guide",
  "/editor-login": "Editor sign in",
  "/reports/content-gap": "Content gap reports",
  "/free-unpaid-printables": "Free printables",
  "/catalog/printables": "Printables",
  "/tide-fire-and-glass": "Tide, Fire and Glass",
};

// Screens whose address carries an id: the prefix names the title. Longest
// prefix wins, so a more specific entry can be added without touching the rest.
const PREFIXES = [
  ["/admin", "Admin"],
  ["/reports/content-gap/", "Content gap report"],
  ["/reports", "Internal report"],
  ["/storybooks/", "Storybook reader"],
  ["/classroom/", "Classroom"],
  ["/fill-printable/", "Fill in a printable"],
  ["/safety-printables/fill/", "Fill in a safety sheet"],
];

function metaFor(pathname) {
  const path = String(pathname || "/").toLowerCase().replace(/\/+$/, "") || "/";
  if (EXACT[path]) return { path, title: EXACT[path] };
  const match = PREFIXES.filter(([prefix]) => path.startsWith(prefix)).sort(
    (a, b) => b[0].length - a[0].length
  )[0];
  return match ? { path, title: match[1] } : null;
}

export default function NoindexPaths() {
  const { pathname } = useLocation();
  const meta = metaFor(pathname);
  const path = meta?.path;
  const title = meta?.title;

  useEffect(() => {
    if (!path || !title) return undefined;
    applySeo({ title, path });
    return applyNoindex();
  }, [path, title]);

  return null;
}