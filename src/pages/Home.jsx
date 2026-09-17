import React from "react";
import SiteNav from "@/components/accesslabs/SiteNav";
import Hero from "@/components/accesslabs/Hero";
import Catalog from "@/components/accesslabs/Catalog";
import PrintableStudio from "@/components/accesslabs/PrintableStudio";
import KnowledgeFooter from "@/components/accesslabs/KnowledgeFooter";
import SafetyAnchor from "@/components/accesslabs/SafetyAnchor";

const HERO_IMAGE =
  "https://media.base44.com/images/public/6aac5b702d3cebcc19353126/d8c6f7b5d_generated_ebcb2266.jpg";

export default function Home() {
  return (
    <div className="relative bg-canvas">
      <SiteNav />
      <main>
        <Hero heroImage={HERO_IMAGE} />
        <Catalog />
        <PrintableStudio />
      </main>
      <KnowledgeFooter />
      <SafetyAnchor />
    </div>
  );
}