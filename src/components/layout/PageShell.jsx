import React from "react";
import SiteHeader from "@/components/home/SiteHeader";
import SiteFooter from "@/components/home/SiteFooter";

export default function PageShell({ setting, children, mainClassName }) {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <SiteHeader />
      <main className={`flex-1 ${mainClassName || ""}`}>{children}</main>
      <SiteFooter setting={setting} />
    </div>
  );
}