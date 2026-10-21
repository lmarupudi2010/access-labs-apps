import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";

const sections = [
  {
    heading: "1. Overview",
    paragraphs: [
      "We want you to feel confident in every purchase from Access Labs Apps. This Refund Policy explains when refunds are available and how to request one.",
      "This is placeholder content — please review and edit it with your legal advisor before launch.",
    ],
  },
  {
    heading: "2. Digital Products & Free Printables",
    paragraphs: [
      "Free printables and free digital products are provided at no cost and are non-refundable by nature.",
      "Paid digital products (such as planners or activity kits) may be eligible for a refund within [14] days of purchase if the file is defective or not as described.",
    ],
  },
  {
    heading: "3. App Subscriptions",
    paragraphs: [
      "Subscriptions billed monthly or annually may be cancelled at any time. Cancellation stops future renewals but does not automatically refund the current period.",
      "If you experience a significant issue with an app, contact us within [7] days of the charge for a review.",
    ],
  },
  {
    heading: "4. Books & Physical Goods",
    paragraphs: [
      "Physical books are fulfilled through third-party retailers such as Amazon KDP. Returns and refunds for physical books follow the respective retailer's return policy.",
      "Please direct book return requests to the retailer listed on your order confirmation.",
    ],
  },
  {
    heading: "5. How to Request a Refund",
    paragraphs: [
      "To request a refund, contact us through our Contact page with your order details, the product name, and a brief description of the issue.",
    ],
  },
  {
    heading: "6. Processing Time",
    paragraphs: [
      "Approved refunds are typically processed within [5–10] business days to the original payment method. Timing depends on your bank or payment provider.",
    ],
  },
  {
    heading: "7. Non-Refundable Items",
    paragraphs: [
      "Items marked as final sale, and requests made outside the eligible window, are generally non-refundable.",
    ],
  },
  {
    heading: "8. Changes to This Policy",
    paragraphs: [
      "We may update this Refund Policy from time to time. The updated version will be posted here with a revised date.",
    ],
  },
  {
    heading: "9. Contact Us",
    paragraphs: [
      "Questions about refunds? Please reach out through our Contact page. [Insert contact email here.]",
    ],
  },
];

export default function Refund() {
  React.useEffect(() => {
    applySeo({
      title: "Refund policy",
      description:
        "How refunds work for digital downloads and club memberships, and how to ask for one.",
      path: "/refund",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Refund Policy"
        lastUpdated="September 17, 2026"
        intro="Our goal is your satisfaction. This policy explains refund options for our apps, books, and digital products."
        sections={sections}
      />
    </PageShell>
  );
}