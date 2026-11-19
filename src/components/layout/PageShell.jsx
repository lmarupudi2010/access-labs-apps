import React, { useEffect } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import SiteFooter from "@/components/home/SiteFooter";
import { applySeo } from "@/lib/seo";

// The shared page frame. A page that has no SEO of its own passes `seo`, and
// the shell then sets its title, description and canonical for the route — so
// every page carries a title of its own and none of them repeat.
export default function PageShell({ setting, children, mainClassName, seo }) {
  const title = seo?.title;
  const description = seo?.description;
  const path = seo?.path;

  useEffect(() => {
    if (title) applySeo({ title, description, path });
  }, [title, description, path]);

  return (
    // pb-16 keeps the fixed five-door bar on phones from covering the footer.
    <div className="min-h-screen bg-background text-foreground flex flex-col pb-16 md:pb-0">
      <SiteHeader />
      <main className={`flex-1 ${mainClassName || ""}`}>{children}</main>
      <SiteFooter setting={setting} />
    </div>
  );
}