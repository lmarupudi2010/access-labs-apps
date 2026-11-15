import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { canonicalCase } from "@/lib/seo";

// One address per page: an address still carrying the old capitalisation
// (/Shop, /About, /Catalog/Printables) is sent to the lower-case spelling, with
// the query string and hash kept so a deep link still lands where it pointed.
// Runs on every route change and replaces the history entry, so the back button
// never walks back into the old spelling.
export default function AddressNormalizer() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const canonical = canonicalCase(pathname);
    if (canonical !== pathname) {
      navigate(`${canonical}${search}${hash}`, { replace: true });
    }
  }, [pathname, search, hash, navigate]);

  return null;
}