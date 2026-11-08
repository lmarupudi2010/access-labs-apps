import { useEffect } from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { organizationJsonLd } from "@/lib/seo";

// The site-wide Organization node — mounted once in App, so every page carries
// it. Built from Site Settings only: name, logo, contact details and the social
// profiles an admin has actually filled in. It uses its own script id so a
// page's own schema (which applySeo replaces on every route change) leaves it
// alone.
export default function OrganizationSchema() {
  const { setting, loading } = useSiteSetting();

  useEffect(() => {
    if (loading) return;
    let script = document.getElementById("org-jsonld");
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = "org-jsonld";
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(organizationJsonLd(setting));
  }, [setting, loading]);

  return null;
}