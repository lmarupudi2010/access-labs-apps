import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";

const PRIVACY_LINE =
  "We don't sell personal data or show ads in our stories. Children do not create accounts; parents manage all purchases. We count page views only if you accept the cookie banner.";

const sections = [
  {
    heading: "1. Overview",
    paragraphs: [
      "Who we are: Access Labs Apps, publisher of children's stories, family safety tools and printables at accesslabsapps.com. You can reach us at contact@accesslabsapps.com. Our business address is shown on the Contact page once it is confirmed.",
      "This policy explains what we collect when you use the site, why we collect it, how long we keep it, and how to have it removed or corrected.",
      `In short: ${PRIVACY_LINE}`,
    ],
  },
  {
    heading: "2. What We Collect",
    paragraphs: [
      "Your account email address, if you create an account. It is how you sign in, and it is what links your purchases, your membership and saved sheets to you.",
      "Your email address, if you join our newsletter or ask for the free printable of the week. We ask for your consent at the moment you sign up, and every email we send includes an unsubscribe link.",
      "Purchase and licence keys. When you buy a book or join a membership, the licence key from your receipt is stored against your account so we can confirm your access, and lock it again if the purchase is refunded or cancelled. We never see or store your card number — see section 8 on payments.",
      "What you write to us, if you use the contact form: your name, your email address and your message.",
      "Your own saved content, only when you are signed in and choose to save it: filled-in printable sheets, reading progress, reader preferences, and any storybook you upload. This is visible only to you and to our administrators.",
      "That is the complete list. There is no field anywhere on this site for a child's name, age, birthday, photograph, school or location, and we never ask for one.",
    ],
  },
  {
    heading: "3. Children's Privacy",
    paragraphs: [
      "Children do not create accounts. A parent or guardian creates the account, manages every purchase and is the only person we deal with.",
      "Our stories, read-along narration and printables run in your browser. What a child taps, reads or listens to is not sent to us, and we never ask for a child's name, age, birthday, photograph, school or location anywhere on this site.",
      "If you are a parent or guardian and your child has saved anything while signed in to your account — a filled-in printable sheet, a reading-progress record, a recorded narration, or a storybook you uploaded — you can review and delete it yourself in Settings, and deleting the account removes all of it. Write to contact@accesslabsapps.com and we will confirm what is held and delete it within 30 days.",
    ],
  },
  {
    heading: "4. Cookies and Browser Storage",
    paragraphs: [
      "We use cookies and similar browser storage for one purpose only: recognizing you while you are logged in, and remembering your own reader settings on your own device.",
      "We do not use advertising or behavioural-tracking cookies, we do not build visitor profiles, and we do not embed third-party advertising scripts.",
      "When you first arrive, a banner asks whether we may count page views. Nothing beyond essential sign-in storage is recorded until you press Accept; Decline works exactly the same way, and you can change your choice at any time using \"Cookie settings\" in the footer.",
    ],
  },
  {
    heading: "5. Analytics We Use",
    paragraphs: [
      "We use two analytics tools, and nothing else:",
      "1. Base44 analytics — the platform that hosts this site. It records page views, downloads and sign-up events so we can see which stories and printables families use. It sets no advertising identifier, builds no profile and does not follow you to other websites.",
      "2. Google Search Console — Google's own report on how our pages appear in Google Search results. Google reports totals to us; it sets no cookie in your browser.",
      "How to opt out: press Decline on the cookie banner, or open \"Cookie settings\" in the footer to change your mind later. You can also use your browser's tracking protection or a content blocker. The site works normally either way.",
      "Analytics records are never linked to your child, and they are never sold or shared for advertising.",
    ],
  },
  {
    heading: "6. SafeCircle and Location Data",
    paragraphs: [
      "SafeCircle is our family safety app. This website never asks for your location. Location is used only inside the SafeCircle app, and only after you allow it on your device.",
      "What is collected: the approximate or precise location your device reports while you have location sharing switched on for your circle, or while you send a check-in or an emergency alert, together with the time of that update.",
      "Who sees it: only the family members you have invited to your own circle. Our team does not look at your location, except where you ask us for technical support and only for as long as it takes to answer you. We never sell location data and never share it with advertisers.",
      "How long we keep it: live location is held only while sharing or a check-in is active, and is removed as soon as you switch sharing off. Location history is kept for 30 days and then deleted. You can switch location sharing off at any time in the app, and you can ask us to delete your location history using the contact details in section 17.",
    ],
  },
  {
    heading: "7. No Advertising, No Selling Your Data",
    paragraphs: [
      "We do not run advertising and we do not sell, rent or trade personal information.",
    ],
  },
  {
    heading: "8. Payments",
    paragraphs: [
      "Paid downloads and memberships are processed by Gumroad, which acts as the merchant of record for purchases in US dollars, and by Razorpay for payments made in Indian rupees (INR).",
      "Your card or bank details are entered on their secure checkout pages and are never shared with us. We receive only confirmation that the payment succeeded, which product was bought, and the licence key that unlocks it. The payment provider's own privacy policy governs the payment details you give them.",
    ],
  },
  {
    heading: "9. How We Use Your Information",
    paragraphs: [
      "To send you the free printable or newsletter you asked for and to reply when you contact us.",
      "To confirm your access to a purchased book or Club membership, and to save your own sheets, reading progress and preferences so they are there when you come back.",
      "To keep the site secure and available — for example, limiting repeated form submissions so the service stays up for everyone.",
      "To see which pages are used, in aggregate, so we can improve the service.",
    ],
  },
  {
    heading: "10. Who We Share It With",
    paragraphs: [
      "Only the service providers who host and operate this site on our behalf, under contract, and only as far as needed to run it for you. We do not sell or trade personal information, and we never share it for advertising.",
    ],
  },
  {
    heading: "11. How We Protect It",
    paragraphs: [
      "Forms are validated and rate limited on the server. Subscriber, contact and licence records are readable only by our administrators, and messages are stored in access-controlled systems. No method of transmission over the internet is completely secure, but we work to protect what you give us.",
    ],
  },
  {
    heading: "12. Your Rights in the United States (COPPA)",
    paragraphs: [
      "We comply with the Children's Online Privacy Protection Act (COPPA). This site is intended for parents, teachers and other adults, not for children, and we do not knowingly collect personal information from a child under 13. We do not serve behavioural advertising to anyone.",
      "If you believe a child has sent us personal information, write to us and we will delete it.",
    ],
  },
  {
    heading: "13. Your Rights in India (DPDP Act, 2023)",
    paragraphs: [
      "If you are in India, the Digital Personal Data Protection Act, 2023 applies to us. We process your email address on the basis of the consent you give when you sign up, and for the legitimate uses the Act allows, such as keeping a record of what you have paid for.",
      "You may ask for a summary of the personal data we hold about you, ask us to correct or erase it, nominate another person to exercise your rights for you, and withdraw your consent at any time by unsubscribing or writing to us. Withdrawing consent does not affect access you have already paid for, but we may not be able to keep providing the service without an email address to reach you.",
    ],
  },
  {
    heading: "14. How Long We Keep It",
    paragraphs: [
      "Different records are kept for different lengths of time, because some are needed long after you last visit the site. The table below sets out each one.",
    ],
    table: {
      columns: ["What we hold", "How long we keep it"],
      rows: [
        [
          "Account data — sign-in email, saved printable sheets, reading progress and reader preferences",
          "While your account is open. Deleted within 30 days of a verified deletion request.",
        ],
        [
          "Purchase records — order confirmation, licence keys and the amount paid",
          "7 years from the date of purchase, because tax and accounting law requires it. Then deleted.",
        ],
        [
          "Analytics — page views, device type, country and referring site, in aggregate",
          "14 months, then deleted.",
        ],
        [
          "SafeCircle location history",
          "30 days, then deleted. Live location is held only while sharing or a check-in is active.",
        ],
        [
          "Newsletter emails",
          "Until you unsubscribe or ask us to remove the address.",
        ],
      ],
    },
  },
  {
    heading: "15. Deleting Your Account and Your Data",
    paragraphs: [
      "Write to contact@accesslabsapps.com from the email address on your account and ask us to delete it. We will confirm once it is done, normally within 30 days.",
      "We delete your account, your newsletter subscriber record, your saved printable sheets and reading progress, any storybooks you have uploaded, and your SafeCircle location history. We keep a record of a paid purchase for as long as tax and accounting law requires, and then delete it. Book licences and Club memberships are ended when the purchase is cancelled or refunded.",
      "You can also unsubscribe from any email we send using the link at the bottom of it, delete individual saved sheets yourself while signed in, and switch off location sharing in SafeCircle at any time.",
    ],
  },
  {
    heading: "16. Changes to This Policy",
    paragraphs: [
      "We may update this Privacy Policy from time to time. The updated version is posted here with a new \"Last updated\" date.",
    ],
  },
  {
    heading: "17. Contact Us",
    paragraphs: [
      "Questions about your data, or a request to have it deleted: write to contact@accesslabsapps.com, or use our Contact page.",
    ],
  },
];

export default function Privacy() {
  React.useEffect(() => {
    applySeo({
      title: "Privacy policy",
      description:
        "What we collect, the analytics we use, how long we keep each record, and how to have your data removed.",
      path: "/privacy",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;
  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Privacy Policy"
        lastUpdated="November 8, 2026"
        intro="Your privacy matters to us. This policy describes how Access Labs Apps handles your information."
        sections={sections}
      />
    </PageShell>
  );
}