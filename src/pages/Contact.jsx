import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ContactSection from "@/components/home/ContactSection";

export default function Contact() {
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <div className="pt-6">
        <ContactSection setting={setting} />
      </div>
    </PageShell>
  );
}