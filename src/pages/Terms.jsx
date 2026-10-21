import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";

const sections = [
  {
    heading: "1. Acceptance of Terms",
    paragraphs: [
      "By accessing or using the Access Labs Apps website, apps, books, and printables (the \"Services\"), you agree to be bound by these Terms of Use. If you do not agree, please do not use the Services.",
      "This is placeholder content — please review and edit it with your legal advisor before launch.",
    ],
  },
  {
    heading: "2. Eligibility",
    paragraphs: [
      "Our Services are intended for families and parents. If you are under 18, please use the Services only with the involvement of a parent or guardian.",
    ],
  },
  {
    heading: "3. Your Account",
    paragraphs: [
      "You are responsible for maintaining the confidentiality of any account credentials and for all activity under your account.",
    ],
  },
  {
    heading: "4. Use of Our Services",
    paragraphs: [
      "You agree to use the Services only for lawful purposes and in a way that does not infringe the rights of others.",
      "You may not misuse, reverse-engineer, or attempt to disrupt the Services.",
    ],
  },
  {
    heading: "5. Intellectual Property",
    paragraphs: [
      "All content we provide — including apps, books, printables, text, graphics, and logos — is owned by or licensed to Access Labs Apps and protected by intellectual property laws.",
      "Free printables may be downloaded and printed for personal, non-commercial family use. You may not resell or redistribute them.",
    ],
  },
  {
    heading: "6. Third-Party Links & Content",
    paragraphs: [
      "Our Services may link to third-party sites (for example, book retailers). We are not responsible for the content or practices of those third parties.",
    ],
  },
  {
    heading: "7. User Content",
    paragraphs: [
      "Any information or content you submit through our forms is provided voluntarily. You grant us a limited license to use it to respond and provide the Services.",
    ],
  },
  {
    heading: "8. Disclaimers",
    paragraphs: [
      "The Services are provided \"as is\" without warranties of any kind. We do not guarantee that every product will be error-free or uninterrupted.",
    ],
  },
  {
    heading: "9. Limitation of Liability",
    paragraphs: [
      "To the fullest extent permitted by law, Access Labs Apps is not liable for any indirect, incidental, or consequential damages arising from your use of the Services.",
    ],
  },
  {
    heading: "10. Indemnification",
    paragraphs: [
      "You agree to indemnify and hold Access Labs Apps harmless from claims arising out of your misuse of the Services or violation of these Terms.",
    ],
  },
  {
    heading: "11. Governing Law",
    paragraphs: [
      "These Terms are governed by the laws of [Your Jurisdiction], without regard to conflict-of-law principles.",
    ],
  },
  {
    heading: "12. Changes to These Terms",
    paragraphs: [
      "We may update these Terms from time to time. Continued use of the Services after changes constitutes acceptance of the updated Terms.",
    ],
  },
  {
    heading: "13. Contact Us",
    paragraphs: [
      "Questions about these Terms? Please reach out through our Contact page. [Insert contact email here.]",
    ],
  },
];

export default function Terms() {
  React.useEffect(() => {
    applySeo({
      title: "Terms of use",
      description:
        "The terms that apply when you use our site, create an account or buy a download from us.",
      path: "/terms",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Terms of Use"
        lastUpdated="September 17, 2026"
        intro="These Terms govern your use of Access Labs Apps' products and website."
        sections={sections}
      />
    </PageShell>
  );
}