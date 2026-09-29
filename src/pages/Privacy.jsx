import React from "react";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";

const sections = [
  {
    heading: "1. Introduction",
    paragraphs: [
      "Access Labs Apps (\"we\", \"us\", or \"our\") respects your privacy and is committed to protecting the personal information of every parent, child, and visitor who uses our apps, books, and printables.",
      "This Privacy Policy explains what information we collect, how we use it, and the choices you have. This is placeholder content — please review and edit it with your legal advisor before launch.",
    ],
  },
  {
    heading: "2. Information We Collect",
    paragraphs: [
      "Account information you provide directly, such as your name and email address when you subscribe or contact us.",
      "Information submitted through forms, including contact messages and any content you choose to share.",
      "Limited usage data, such as which pages you visit, used only to improve our products.",
    ],
  },
  {
    heading: "3. How We Use Your Information",
    paragraphs: [
      "To provide, maintain, and improve our apps, books, and printables.",
      "To respond to your inquiries and send important account or policy notifications.",
      "We never sell your personal information to third parties.",
    ],
  },
  {
    heading: "4. Cookies & Tracking",
    paragraphs: [
      "We use only essential cookies required for the site to function. We do not use third-party advertising or behavioral tracking cookies.",
    ],
  },
  {
    heading: "5. Data Sharing",
    paragraphs: [
      "We share information only with trusted service providers who process it on our behalf under contract, and only to operate our services (for example, hosting and email delivery).",
    ],
  },
  {
    heading: "6. Data Security",
    paragraphs: [
      "We use reasonable administrative, technical, and physical safeguards to protect your information. No method of transmission over the internet is fully secure, but we work to protect your data.",
    ],
  },
  {
    heading: "7. Children's Privacy",
    paragraphs: [
      "Our products are designed for families. We align our practices with COPPA and do not knowingly collect personal information from children under 13 without verifiable parental consent.",
      "If you believe a child has provided us with personal information, please contact us so we can delete it.",
    ],
  },
  {
    heading: "8. Your Rights",
    paragraphs: [
      "You may request access to, correction of, or deletion of your personal information. To exercise any of these rights, contact us using the details below.",
    ],
  },
  {
    heading: "9. Data Retention",
    paragraphs: [
      "We retain personal information only as long as necessary to provide our services and comply with legal obligations.",
    ],
  },
  {
    heading: "10. Changes to This Policy",
    paragraphs: [
      "We may update this Privacy Policy from time to time. We will post the updated version here with a revised \"Last updated\" date.",
    ],
  },
  {
    heading: "11. Contact Us",
    paragraphs: [
      "If you have questions about this Privacy Policy, please reach out through our Contact page. [Insert contact email here.]",
    ],
  },
];

export default function Privacy() {
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Privacy Policy"
        lastUpdated="September 17, 2026"
        intro="Your privacy matters to us. This policy describes how Access Labs Apps handles your information."
        sections={sections}
      />
    </PageShell>
  );
}