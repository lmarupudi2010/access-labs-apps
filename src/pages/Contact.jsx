import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import ContactSection from "@/components/home/ContactSection";

export default function Contact() {
  React.useEffect(() => {
    applySeo({
      title: "Contact us",
      description:
        "Questions about a download, a book or a printable? Send us a message and a real person will reply by email within two business days.",
      path: "/contact",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <div className="pt-6">
        <ContactSection setting={setting} asPage />
      </div>
    </PageShell>
  );
}