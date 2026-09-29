import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import AuthorSection from "@/components/home/AuthorSection";
import AboutTrust from "@/components/about/AboutTrust";
import { usePageMeta } from "@/lib/seo";

export default function About() {
  const { setting, loading } = useSiteSetting();
  usePageMeta({
    title: "About & Trust",
    description:
      "Who we are and how we work: no ads, no third-party trackers, no data about children — just stories and printables made for family life.",
    path: "/About",
  });
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <AboutTrust />
      <AuthorSection setting={setting} />
    </PageShell>
  );
}