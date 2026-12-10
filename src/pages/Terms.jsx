import React from "react";
import { Link } from "react-router-dom";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";
import { BUSINESS_EMAIL } from "@/lib/businessLine";

const linkClass = "text-primary underline underline-offset-2 hover:text-primary/80";

const sections = [
  {
    heading: "1. Agreement",
    paragraphs: [
      "These Terms of Use govern your use of the Access Labs Apps website, apps, books and printables (the \"Services\"). By using the Services you agree to these Terms.",
      <>
        Our{" "}
        <Link to="/privacy" className={linkClass}>
          Privacy Policy
        </Link>{" "}
        explains what we collect and how we handle it, and our{" "}
        <Link to="/refund" className={linkClass}>
          Refund Policy
        </Link>{" "}
        explains when a refund is available. Together with these Terms they make up your
        agreement with us. If you do not agree with them, please do not use the Services.
      </>,
    ],
  },
  {
    heading: "2. Who We Are",
    paragraphs: [
      "Access Labs Apps (\"we\", \"us\", \"our\") publishes digital stories, family safety tools and printables. Access Labs Apps is the seller of the downloads, printables and memberships sold on this site.",
      "You can reach us at {{email}}.",
    ],
  },
  {
    heading: "3. Eligibility",
    paragraphs: [
      "The Services are made for parents, teachers and other adults, to be shared with a child. If you are under 18, please use the Services only with the involvement of a parent or guardian.",
      "A child's reader profile is created and managed by a parent, and a class is created and managed by a teacher.",
    ],
  },
  {
    heading: "4. Your Account",
    paragraphs: [
      "Some parts of the site need an account. You are responsible for keeping your sign-in details confidential and for everything done through your account. Please tell us promptly if you think someone else has access to it.",
    ],
  },
  {
    heading: "5. Prices, Payment and Taxes",
    paragraphs: [
      "Prices are shown on the product page and again at checkout, in the currency used for your order. The total you pay, including any tax that applies, is shown on the payment page before you confirm it.",
      "Payment is handled by Base44 Payments, the payment provider built into the platform that hosts this site. You enter your card or bank details on its own secure page, and those details never reach us. Its own terms of service and privacy policy also apply to the processing of your payment.",
      "Access Labs Apps is the seller of your order. Your receipt comes from the payment provider, and refunds are handled as our Refund Policy sets out.",
      "We may change our prices. A change never affects an order you have already completed.",
    ],
  },
  {
    heading: "6. Your Consumer Rights",
    paragraphs: [
      "Nothing in these Terms or in our Refund Policy takes away a right you have under the consumer law of the country you live in. If any part of these Terms is inconsistent with a right the law gives you, that right applies instead.",
      "Where the law gives you a right to cancel a digital purchase within a set number of days, that right ends once the download has started, because a downloaded file cannot be returned. It does not affect your right to a refund when a file is faulty or not as described.",
      <>
        How to ask for a refund, and what is refundable, is set out in our{" "}
        <Link to="/refund" className={linkClass}>
          Refund Policy
        </Link>
        .
      </>,
    ],
  },
  {
    heading: "7. What Your Purchase Lets You Do",
    paragraphs: [
      "Our apps, books, printables, text, images and logos are owned by or licensed to Access Labs Apps and protected by copyright and other intellectual property laws.",
      "Buying or downloading our material gives you a personal, non-transferable licence to read, print and use it with your own family or, under a classroom licence, your own class. You may not resell it, share it publicly, pass it off as your own, or use it commercially.",
      "Free printables follow the same rule: personal, non-commercial use with your family or your own class, never resold or redistributed.",
    ],
  },
  {
    heading: "8. Memberships and Recurring Payments",
    paragraphs: [
      "A membership is a subscription. You are charged when you join and then at the same interval, monthly or yearly, until you cancel. The plans, their prices, their terms and any free trial are shown on the Membership page before you pay.",
      "You can cancel at any time from your account page, or by writing to us. Cancelling stops future payments, and your access continues to the end of the period you have already paid for.",
      "We do not give partial refunds for the unused part of a period. If you were charged in error, or charged twice, tell us and we will put it right.",
      "A classroom licence is for a verified teacher and covers that teacher's own class for the term bought. It does not cover a whole school or district.",
    ],
  },
  {
    heading: "9. Access Codes and Access to Purchased Books",
    paragraphs: [
      "A book, printable pack or digital product you buy is unlocked on the account you bought it with. If you bought it without signing in, we match the purchase to the account that uses the email address you paid with.",
      "A promotional access code opens the access described on the code page for its stated period. It needs no card, it is not a subscription, and it stops on its own when its period ends, so nothing is charged and nothing renews.",
      "Purchases and codes are personal to the buyer. If a purchase is refunded, cancelled or charged back, or access is shared well beyond your household or class, we may withdraw it. Please tell us promptly if you think someone else is using your account or a code that is not theirs.",
    ],
  },
  {
    heading: "10. Acceptable Use",
    paragraphs: [
      "Please use the Services lawfully and without infringing anyone else's rights. In particular, do not attempt to break, overload, scrape or reverse-engineer the Services, and do not upload anything you do not have the right to share.",
      "If you seriously or repeatedly break these Terms, we may suspend or end your access to the Services.",
    ],
  },
  {
    heading: "11. Content You Provide",
    paragraphs: [
      "Anything you write or upload — a contact message, a review, a filled-in sheet, a storybook — stays yours. You give us only the limited permission needed to store it, show it back to you, and let our administrators support you when you ask for help.",
      "A review is read by an administrator before it appears on the site, and is shown with the short display name the site sets from your account.",
      <>
        What we keep, who can see it and for how long is set out in our{" "}
        <Link to="/privacy" className={linkClass}>
          Privacy Policy
        </Link>
        .
      </>,
    ],
  },
  {
    heading: "12. Physical Books and Third-Party Retailers",
    paragraphs: [
      "Printed books are sold, printed and shipped by third-party retailers such as Amazon KDP. Those orders are governed by the retailer's own terms, prices, delivery times and returns policy, not by these Terms, and we do not take or fulfil them.",
    ],
  },
  {
    heading: "13. Third-Party Links and Services",
    paragraphs: [
      "The Services link to third-party sites and rely on third-party providers for hosting, payments and narration. We are not responsible for the content or the practices of those third parties.",
    ],
  },
  {
    heading: "14. Disclaimers",
    paragraphs: [
      "Our stories, printables and guides support parents and teachers. They are not medical, legal or professional advice, and safety information such as emergency numbers should always be confirmed with the official source for your country before you rely on it.",
      "The Services are provided \"as is\". We do not promise that every product will be error-free, or that the Services will always be available without interruption.",
    ],
  },
  {
    heading: "15. Limitation of Liability",
    paragraphs: [
      "To the fullest extent the law allows, Access Labs Apps is not liable for indirect, incidental or consequential loss arising from your use of the Services. Nothing in these Terms limits any liability that cannot be limited by law.",
    ],
  },
  {
    heading: "16. Indemnity",
    paragraphs: [
      "You agree to indemnify and hold Access Labs Apps harmless from claims arising out of your misuse of the Services or your breach of these Terms.",
    ],
  },
  {
    heading: "17. Governing Law and Disputes",
    paragraphs: [
      "These Terms are governed by the laws of India, and the courts of India may hear a dispute arising from them or from the Services.",
      "If you live in a country whose consumer law gives you rights that cannot be excluded, nothing here affects those rights, and you may also bring a claim in the courts of the place where you live.",
    ],
  },
  {
    heading: "18. Changes to These Terms",
    paragraphs: [
      "We may update these Terms from time to time. The updated version is posted here with a new \"Last updated\" date, and continuing to use the Services after a change means you accept the updated Terms.",
      "We may also add, change or withdraw products and features. A change never shortens a period of access you have already paid for.",
    ],
  },
  {
    heading: "19. Contact Us",
    paragraphs: [
      "Questions about these Terms: write to {{email}}.",
      <>
        You can also use our{" "}
        <Link to="/contact" className={linkClass}>
          Contact page
        </Link>
        .
      </>,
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

  // The contact address comes from the site's own settings, so the Terms always
  // name the address an admin has actually saved — never a typed one.
  const email = String(setting?.contactEmail || "").trim() || BUSINESS_EMAIL;
  const renderedSections = sections.map((s) => ({
    ...s,
    paragraphs: (s.paragraphs || []).map((p) =>
      typeof p === "string" ? p.split("{{email}}").join(email) : p
    ),
  }));

  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Terms of Use"
        lastUpdated="December 10, 2026"
        intro="These Terms govern your use of Access Labs Apps' products and website."
        sections={renderedSections}
        showDraft={false}
      />
    </PageShell>
  );
}