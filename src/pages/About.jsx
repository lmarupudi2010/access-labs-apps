import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import AuthorSection from "@/components/home/AuthorSection";

export default function About() {
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <div className="pt-6">
        <AuthorSection setting={setting} />
      </div>
    </PageShell>
  );
}