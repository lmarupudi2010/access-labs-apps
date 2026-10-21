import React from "react";
import { applySeo } from "@/lib/seo";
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
    heading: "2. The Information We Collect",
    paragraphs: [
      "A subscriber email address, and only when you choose to give it — for example to receive the free printable of the week. We ask for your consent at the moment you sign up, and every email we send includes a way to unsubscribe.",
      "The contents of a message you send us through the contact form: your name, your email address, and what you write to us.",
      "That is the complete list. We do not collect anything else.",
    ],
  },
  {
    heading: "3. No Data About Children",
    paragraphs: [
      "We do not collect, store, infer or share any information about a child. There is no field anywhere on this site for a child's name, photograph, age, birthday, school or location, and we do not ask for one.",
      "Our stories and read-along features run in your browser. Nothing your child taps, reads or listens to is sent to us or to anyone else.",
    ],
  },
  {
    heading: "4. No Advertising, No Third-Party Trackers",
    paragraphs: [
      "We do not run advertising, and we do not embed third-party advertising, analytics or behavioural-tracking scripts. We do not build profiles of visitors and we never sell or rent personal information.",
    ],
  },
  {
    heading: "5. How We Use Your Information",
    paragraphs: [
      "To send you the free printable you asked for and the newsletter you signed up to, and to reply when you contact us.",
      "To keep the site working securely — for example, rate limiting repeated form submissions so the service stays available for everyone.",
    ],
  },
  {
    heading: "6. Cookies & Tracking",
    paragraphs: [
      "We use only the essential browser storage required for the site to function, such as keeping you signed in and remembering your reader preferences on your own device. We do not use advertising or behavioural-tracking cookies, and there are no third-party trackers on this site.",
    ],
  },
  {
    heading: "7. Data Sharing",
    paragraphs: [
      "We share information only with the service providers who host and operate this site on our behalf, under contract, and only as needed to run it. We do not sell or trade personal information.",
    ],
  },
  {
    heading: "8. Data Security",
    paragraphs: [
      "Forms are validated and rate limited on the server, subscriber and contact records are readable and writable only by our administrators, and messages are stored in access-controlled systems. No method of transmission over the internet is fully secure, but we work to protect your data.",
    ],
  },
  {
    heading: "9. Your Rights",
    paragraphs: [
      "You may ask us to access, correct or delete the email address or message you gave us, and you can unsubscribe from any email we send. Contact us and we will action it.",
    ],
  },
  {
    heading: "10. Data Retention",
    paragraphs: [
      "We keep a subscriber email address until you unsubscribe or ask us to delete it, and contact messages only as long as needed to respond and keep our records straight.",
    ],
  },
  {
    heading: "11. Children's Privacy",
    paragraphs: [
      "Our products are designed for families and are used with a parent or teacher. Because we collect no information about children at all, there is no child profile to review, export or delete.",
    ],
  },
  {
    heading: "12. Changes to This Policy",
    paragraphs: [
      "We may update this Privacy Policy from time to time. We will post the updated version here with a revised \"Last updated\" date.",
    ],
  },
  {
    heading: "13. Contact Us",
    paragraphs: [
      "If you have questions about this Privacy Policy, please reach out through our Contact page.",
    ],
  },
];

export default function Privacy() {
  React.useEffect(() => {
    applySeo({
      title: "Privacy policy",
      description:
        "What we collect (an email address with your consent, nothing about your child), how it is used, and how to have it removed.",
      path: "/privacy",
    });
  }, []);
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