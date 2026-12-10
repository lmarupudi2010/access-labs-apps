import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";

const sections = [
  {
    heading: "1. What this policy covers",
    paragraphs: [
      "This policy covers everything you buy on accesslabsapps.com: paid downloads, memberships, classroom licences and the free printables. It explains when we refund you and how to ask.",
      "If the consumer law where you live gives you a stronger right to cancel or to a refund, that right applies, and nothing here takes it away.",
    ],
  },
  {
    heading: "2. The rules at a glance",
    table: {
      columns: ["What you bought", "When we refund", "Time limit"],
      rows: [
        [
          "Paid download",
          "The file will not open, pages are missing or damaged, or it is not what the product page described.",
          "14 days from purchase",
        ],
        [
          "Membership",
          "You were charged in error, or charged twice.",
          "As soon as you tell us",
        ],
        [
          "Membership, change of mind",
          "We do not refund the rest of a period you have already paid for. Cancel and you are not charged again.",
          "Cancel any time",
        ],
        [
          "Classroom or school licence",
          "You were charged in error, or charged twice.",
          "As soon as you tell us",
        ],
        [
          "Free printable",
          "Nothing to refund, because it costs nothing. We fix or replace a file that will not open.",
          "Any time",
        ],
        [
          "Printed book from Amazon",
          "Amazon handles the return and the refund under its own policy for your order.",
          "Amazon's return window",
        ],
      ],
    },
  },
  {
    heading: "3. Paid downloads: 14 days",
    paragraphs: [
      "If a paid download will not open, is missing pages or is corrupted, or is not what its product page described, tell us within 14 days of buying it. We will either refund it or send you a corrected file, whichever sorts it out for you.",
      "A download cannot be returned, so we do not refund a file that works and matches its description just because you have changed your mind after downloading it. If you are unsure about a title, use the free sample pages and Look inside preview on its page before you buy.",
    ],
  },
  {
    heading: "4. Memberships, including free trials",
    paragraphs: [
      "Cancel at any time from your account page, where there is a Cancel membership button, or by writing to us. Cancelling stops the next charge. You keep access until the end of the period you have already paid for.",
      "Some plans start with a free trial, which needs a card at checkout. The first charge is taken when the trial ends. If you cancel before the trial ends, you are not charged.",
      "We do not refund the unused part of a billing period after you cancel, because the membership was available to you for that whole period. If a charge was taken in error, or you were charged twice, tell us and we will refund it in full.",
    ],
  },
  {
    heading: "5. Classroom and school licences",
    paragraphs: [
      "A classroom licence is paid for a year and follows the same rules as a membership: cancel any time, and access runs to the end of the year you have paid for, with no refund for the unused months.",
      "A licence bought in error, or charged twice, is refunded in full once we have checked it.",
    ],
  },
  {
    heading: "6. Printed books",
    paragraphs: [
      "Paperbacks and hardcovers are sold, printed and shipped by Amazon, so their return and refund are handled by Amazon under the policy for your order. We cannot process a return or a refund for a printed copy ourselves, but tell us if something goes wrong and we will help you find the right Amazon route.",
    ],
  },
  {
    heading: "7. How to ask for a refund",
    paragraphs: [
      "Email contact@accesslabsapps.com from the address you used at checkout, and include the product or plan name, the date of purchase and what went wrong. If a file is faulty, a screenshot or the exact error message helps us fix it faster.",
      "We reply to every request and tell you the outcome. If we approve a refund, you do not need to do anything else.",
    ],
  },
  {
    heading: "8. How the money comes back",
    paragraphs: [
      "Purchases are taken by Base44 Payments, the payment provider built into the platform this site runs on, and its confirmation email is your receipt. We issue an approved refund through Base44 Payments to the card or account you paid with.",
      "The money normally arrives within 5 to 10 business days. Your bank or card issuer can take a little longer to show it, and we cannot speed that part up.",
    ],
  },
  {
    heading: "9. What we cannot refund",
    paragraphs: [
      "A download reported after the 14-day window, or one that works and matches its description. The unused part of a membership or classroom period. Anything that was free. A printed book bought from Amazon, where Amazon's own policy applies.",
    ],
  },
  {
    heading: "10. Changes to this policy",
    paragraphs: [
      "We may update this policy. The version posted here, with its Last updated date, is the one that applies to a purchase made after that date.",
    ],
  },
  {
    heading: "11. Contact us",
    paragraphs: [
      "Questions about a refund: write to contact@accesslabsapps.com, or use our Contact page.",
    ],
  },
];

export default function Refund() {
  React.useEffect(() => {
    applySeo({
      title: "Refund policy",
      description:
        "When we refund a paid download, a membership or a classroom licence, how to ask for one, and how long the money takes to come back.",
      path: "/refund",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Refund Policy"
        lastUpdated="December 10, 2026"
        intro="If something you paid for is faulty or not what its page described, tell us and we will refund it or fix it. This page sets out exactly when that applies."
        sections={sections}
        showDraftNotice={false}
      />
    </PageShell>
  );
}