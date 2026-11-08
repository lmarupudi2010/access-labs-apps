import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";

// Only what the site actually does today. No conformance level is claimed.
const sections = [
  {
    heading: "1. Reading the site",
    paragraphs: [
      "Every page works with a keyboard alone: Tab moves through links and controls, Enter follows them, and the reader's page-turn buttons are reachable without a mouse. Focus outlines are visible throughout.",
      "Story text can be enlarged with your browser's own zoom or text-size setting without breaking the layout, and the read-along reader offers a larger-text option.",
    ],
  },
  {
    heading: "2. Images and motion",
    paragraphs: [
      "Illustrations carry a description of what they show, and decorative shapes are hidden from screen readers. Book covers are described as the cover of that book by its author.",
      "Page-turn animations and the drifting backgrounds switch off automatically when your device asks for reduced motion.",
    ],
  },
  {
    heading: "3. Colour and contrast",
    paragraphs: [
      "Body text and buttons were built to stay readable against their backgrounds, and the reader has a night mode and a dyslexia-friendly font option. If any text is hard to read for you, tell us and we will fix it.",
    ],
  },
  {
    heading: "4. Tell us about a barrier",
    paragraphs: [
      "If something on this site stops you or your child from using it, write to contact@accesslabsapps.com with the page and what happened. We will reply within two business days and tell you what we can change.",
    ],
  },
];

export default function Accessibility() {
  React.useEffect(() => {
    applySeo({
      title: "Accessibility",
      description:
        "How Access Labs Apps works with keyboards, screen readers, larger text and reduced motion, and how to report a barrier.",
      path: "/accessibility",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Accessibility"
        lastUpdated="November 8, 2026"
        intro="What we have built for accessibility, and how to tell us when something does not work for you."
        sections={sections}
      />
    </PageShell>
  );
}