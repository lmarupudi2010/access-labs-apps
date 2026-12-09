import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// Every address the site serves is lowercase. An older mixed-case address — in a
// bookmark, an inbound link or a page cached before the change — is sent to the
// lowercase one, keeping its query and hash. A handful of retired names point at
// the page that replaced them rather than at a lowercase version of themselves.
const RETIRED = {
  "/ForSchools": "/schools",
  "/Browse": "/books",
  "/Catalog/Books": "/books",
  "/Catalog/Printables": "/free-unpaid-printables",
  "/Catalog/Apps": "/apps",
  "/Catalog/Digital": "/catalog/digital",
  "/StoryAdvisor": "/books",
  "/PrintableAdvisor": "/free-unpaid-printables",
  "/DigitalAdvisor": "/catalog/digital",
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