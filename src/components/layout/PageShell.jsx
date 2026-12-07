import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";
import SiteHeader from "@/components/home/SiteHeader";
import SiteFooter from "@/components/home/SiteFooter";
import { applyCanonical, applySeo } from "@/lib/seo";

// The shared page frame. A page that has no SEO of its own passes `seo`, and
// the shell then sets its title, description and canonical for the route — so
// every page carries a title of its own and none of them repeat.
export default function PageShell({ setting, children, mainClassName, seo, hideFooter = false }) {
  const title = seo?.title;
  const description = seo?.description;
  const path = seo?.path;
  // A page may also hand over its share image and its schema; both are passed on
  // to applySeo, so a page's seo prop is the whole of its head.
  const image = seo?.image;
  const jsonLd = seo?.jsonLd;
  // Schema is compared by its content, so a page that rebuilds the same node on
  // every render does not rewrite the head each time.
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : "";

  const { pathname } = useLocation();

  // A page with SEO of its own sets all of it here. A page without one still gets
  // a canonical of its own address, so it never keeps the previous page's.
  useEffect(() => {
    if (title) applySeo({ title, description, path, image, jsonLd });
    else applyCanonical(pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, path, image, jsonLdKey, pathname]);

  return (
    // pb-16 keeps the fixed five-door bar on phones from covering the footer.
    <div className="min-h-screen bg-background text-foreground flex flex-col pb-16 md:pb-0">
      <SiteHeader />
      <main className={`flex-1 ${mainClassName || ""}`}>{children}</main>
      {hideFooter ? null : <SiteFooter setting={setting} />}
    </div>
  );
}