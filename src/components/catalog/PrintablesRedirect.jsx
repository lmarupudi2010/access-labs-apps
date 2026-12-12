import { Navigate, useLocation } from "react-router-dom";

// The old printables catalogue address. Activity packs and story files have
// their own pages. Everything else from that catalogue is on Paid Printables,
// and the query string still filters that shelf.
export default function PrintablesRedirect() {
  const { search, hash } = useLocation();
  const category = new URLSearchParams(search).get("category") || "";
  const key = category.trim().toLowerCase();
  if (key === "activity packs") {
    return <Navigate to={{ pathname: "/activity-packs", hash }} replace />;
  }
  if (key === "complete books" || key === "complete book" || key === "storybook" || key === "storybooks") {
    return <Navigate to={{ pathname: "/storybook-printables", hash }} replace />;
  }
  return <Navigate to={{ pathname: "/paid-printables", search, hash }} replace />;
}

// The old /free-unpaid-printables address. Colouring and activity-pack filters
// open the tab that now holds those sheets. A plain visit opens Free Printables.
export function LegacyFreeRedirect() {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  const category = (params.get("category") || "").trim().toLowerCase();
  const skill = (params.get("skill") || "").trim().toLowerCase();
  if (category === "activity packs") {
    return <Navigate to={{ pathname: "/activity-packs", hash }} replace />;
  }
  if (category === "complete books" || category === "complete book" || category === "storybook" || category === "storybooks") {
    return <Navigate to={{ pathname: "/storybook-printables", hash }} replace />;
  }
  if (skill === "colouring" || skill === "coloring") {
    return <Navigate to={{ pathname: "/paid-printables", search, hash }} replace />;
  }
  return <Navigate to={{ pathname: "/free-printables", search, hash }} replace />;
}
