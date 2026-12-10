import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// Every address the site serves is lowercase. An older mixed-case address — in a
// bookmark, an inbound link or a page cached before the change — is sent to the
// lowercase one, keeping its query and hash. Only the retired names with no route
// of their own live here; an address the router already defines (the advisors,
// /ForSchools, /schools, /Browse) is redirected there and nowhere else.
const RETIRED = {
  "/Catalog/Books": "/books",
  "/Catalog/Printables": "/free-printables",
  "/Catalog/Apps": "/apps",
  "/Catalog/Digital": "/catalog/digital",
  "/Club": "/membership",
};

export default function LowercasePaths() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (pathname === pathname.toLowerCase()) return;
    const target = RETIRED[pathname] || pathname.toLowerCase();
    navigate(`${target}${search}${hash}`, { replace: true });
  }, [pathname, search, hash, navigate]);

  return null;
}