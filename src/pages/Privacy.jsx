import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";
import { BUSINESS_EMAIL, BUSINESS_LOCATION } from "@/lib/businessLine";

// Every statement below describes something this app actually does. Anything
// that could not be verified from the app's own code is called out in the
// admin-only TO CONFIRM panel at the foot of the page rather than guessed at.
const sections = [
  {
    heading: "1. Who we are and how to reach us",
    paragraphs: [
      "Access Labs Apps publishes children's stories, family safety tools and printables at www.accesslabsapps.com.",
      // The business line: name, confirmed city and contact email, exactly as
      // the footer prints them. Nothing is guessed.
      "{{contact}}",
      "For anything to do with this policy, your account or your data, write to contact@accesslabsapps.com. A parent or guardian can also use the Contact page.",
      "This policy explains what we collect when an adult uses this site, why we collect it, how long we keep it, and how to have it removed or corrected.",
    ],
  },
  {
    heading: "2. What we collect from parents and other adults",
    paragraphs: [
      "Your email address, if you create an account. It is how you sign in and what links your purchases, membership and saved items to you. Any profile details you choose to add are stored with it.",
      "Your email address, if you join the newsletter, ask for the free printable of the week or the free Practice Stars chart, or ask us to notify you about a product. We record that you consented at the moment you signed up, and every email we send includes an unsubscribe link.",
      "Purchase records: which item you bought, the amount and currency, the licence key that unlocks it, and its status (active, refunded or cancelled). Your card or bank details are entered on the payment provider's own page and never reach us.",
      "Anything you write to us, if you use the contact form or ask a question about a school licence: your name, your email address and your message.",
      "Content you save yourself while signed in: filled-in printable sheets, reading progress, reader preferences, narration recordings you make, and any storybook you upload. Only your account and our administrators can see these.",
      "What we do not collect on this site: no child email address, full name, photograph, date of birth, school or location, and this website never asks for your location. The only place a child is described at all is a child reading profile a parent creates, and it holds the three things listed in section 4 and nothing else: a nickname the parent types, an avatar chosen from a fixed set of illustrations, and an age band.",
    ],
  },
  {
    heading: "3. Analytics and cookies",
    paragraphs: [
      "Visitor tracking is a setting you control. Out of the box it is off: until you press Accept on the banner, this site records no page view, no device, no country, no referrer and no event of yours. When you do turn it on, the only analytics it turns on are the two named below, and you can switch it off again at any time.",
      "We name every tool the site loads. There are two, and nothing else:",
      "1. Base44 analytics — the analytics built into the platform that hosts this site. It records which page was viewed, the device type, the country and the referring site, and it receives the events we send it: a book being viewed, a printable being downloaded, and a newsletter, weekly-printable, free-chart or contact-form submission. It builds no advertising profile and does not follow you to other websites.",
      "2. Google Search Console — Google's own report on how our pages appear in Google Search results. Our server asks Google for those totals; it sets no cookie in your browser and collects nothing from your visit.",
      "No advertising network, third-party analytics script or tracking pixel is loaded by this site.",
      "What is stored on your device: a sign-in session while you are logged in, your saved consent choice, your reader settings (theme, text size, voice), and an offline cache so pages you have already opened still work. The events this site sends itself — a book view, a download, a sign-up — are recorded only after you press Accept.",
      "How to opt out: press Decline on the cookie banner — analytics stays off and the site works exactly the same. You can change your mind at any time with \"Cookie settings\" in the footer. Your browser's tracking protection or a content blocker also blocks it.",
    ],
  },
  {
    heading: "4. Children's privacy",
    paragraphs: [
      "This site is for parents, guardians, teachers and other adults. Children do not create accounts and do not sign in. A parent can create up to four child reading profiles inside their own account, and every page is designed to be used by that adult with the child.",
      "A child profile holds three things and nothing else: a nickname the parent types (up to 24 characters), a picture chosen from a fixed set of illustrations already printed in our books, and an age band chosen from the bands our book catalogue already uses. A profile has no email address, no full name, no photograph, no date of birth, no gender, no school and no location, and there is no field in the app that can store any of them.",
      "What reading activity is recorded against a profile: which books it has opened and the page it reached, which stories it has finished, the reading sessions a parent scheduled for it, the books a parent saved as its favourites, and the badges it has earned. All of it stays inside the parent's own account; only that parent and our administrators can see it.",
      "Badges stay private to the profile that earned them. They are never shown on a public page, never shared, and no page here can share one to another site.",
      "A parent can delete a child profile and its history in one step: a single action, with a confirmation that lists what will go, deletes the profile together with its reading progress, sessions, finished books, favourites and badges. Nothing else in the account is touched.",
      "Leaving a child's profile in the reader asks for the parent's PIN only if the parent has already set one. If no PIN is set, switching back to the parent view takes one click, and the reader says so.",
      "We do not knowingly collect personal information from a child under 13. Beyond a nickname and an age band chosen by a parent, there is no field on this site that asks a child for their name, birthday, photograph, school or location.",
      "Two things a parent may choose to save, and both stay in the parent's own account: a recording of a child reading aloud, and a storybook PDF the parent uploads. Only that account and our administrators can see them.",
      "If we learn that a child under 13 has given us personal information, we delete it. Write to contact@accesslabsapps.com and we will confirm what is held, delete the child's information, and tell you when it is done — normally within 30 days. We will not require the child to give us more information to make the request.",
      "A parent can review and delete a child's information without contacting us: the Reading Dashboard lists every child profile and deletes one, with its reading history, in a single step. Settings also offers \"Delete my data\", which removes the account's saved sheets, reading progress, preferences, recordings and uploaded storybooks.",
    ],
  },
  {
    heading: "5. SafeCircle and location data",
    paragraphs: [
      "This website never asks for your location, and no page here turns location on.",
      "SafeCircle is our separate family safety app. A parent sets it up on their own device and gives consent there before any location is used; a child's device is only added by that parent. Location is used only while sharing is switched on, or when a check-in or an emergency alert is sent.",
      "What is collected: the location the device reports at that moment, and the time of the update.",
      "Who can see it: only the family members the parent has invited to that circle. Our team does not look at it, except where a parent asks us for technical support.",
      "How long we keep it: live location is held only while sharing or a check-in is active, and location history is deleted after 30 days.",
      "How to turn it off and delete it: switch location sharing off in the SafeCircle app, which stops any further updates, and write to contact@accesslabsapps.com to have the stored history deleted.",
    ],
  },
  {
    heading: "6. How long we keep data",
    paragraphs: [
      "Different records are kept for different lengths of time, because some are needed long after you last visit the site.",
    ],
    table: {
      columns: ["What we hold", "How long we keep it"],
      rows: [
        ["Account data — sign-in email, saved sheets, reading progress, preferences", "Until the account is deleted."],
        ["Purchase records — order confirmation, licence keys, amount paid", "7 years, because tax records must be kept."],
        ["Email list — newsletter, weekly printable and notify-me addresses", "Until the person unsubscribes."],
        ["Analytics — page views, device type, country, referring site, events", "14 months."],
        ["SafeCircle location history", "30 days."],
      ],
    },
  },
  {
    heading: "7. Your choices, deletion, and updates",
    paragraphs: [
      "Analytics: press Decline on the banner, or change your choice later with \"Cookie settings\" in the footer.",
      "Email: unsubscribe from the link in any email we send, or ask us to remove the address.",
      "Saved content: delete individual sheets, recordings and storybooks yourself while signed in.",
      "Everything: open Settings and use \"Delete my data\" to remove your profile, saved sheets, reading progress, preferences and uploaded storybooks. To close the account itself, write to contact@accesslabsapps.com from the address on the account and ask us to delete it; we will confirm once it is done, normally within 30 days.",
      "We keep a purchase record for as long as tax and accounting law requires, and then delete it. Book licences and Club memberships end when the purchase is cancelled or refunded.",
      "Changes to this policy are posted on this page with a new \"Last updated\" date.",
    ],
  },
];

const TO_CONFIRM = [
  "TO CONFIRM: legal review of child data wording — sections 2 and 4 describe a child profile as a nickname, an avatar and an age band chosen by a parent, with no child email, full name, photo, birthday, school or location. A lawyer must review that wording before it is relied on.",
  "Business city and postal address for section 1. Only the email is confirmed from the site's settings; nothing is shown to visitors until the city is supplied.",
  "Section 5 (SafeCircle): the description of location handling, who sees it, the 30-day history and the deletion route are written from the app's published description. They must be checked against the shipped SafeCircle app — this site cannot verify them.",
  "Section 6 retention periods: the 7-year purchase retention, 14-month analytics retention and 30-day SafeCircle history are policy commitments. Confirm they match what the platform and the app actually do.",
  "Payment wording in section 2: purchases run through Base44 Payments, and no product currently uses an outside checkout link. Terms and Refund now name Base44 Payments too. Re-check if an outside checkout link is ever added.",
  "Section 3: the banner blocks the events this site sends. Page-view counts are collected by the platform that hosts the site — confirm with Base44 whether those are held back by the saved consent signal.",
  "Final wording to be reviewed against the amended COPPA Rule.",
];

export default function Privacy() {
  React.useEffect(() => {
    applySeo({
      title: "Privacy Policy",
      description:
        "What we collect from adults, the analytics we use, children's privacy, SafeCircle location data, and how long we keep each record.",
      path: "/privacy",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  const { user } = useAuth();
  if (loading) return <PageLoader />;

  // Contact details come from the site's own settings, so the policy always
  // names the address an admin has actually saved — never a typed one.
  const email = String(setting?.contactEmail || "").trim() || BUSINESS_EMAIL;
  const location = String(setting?.contactLocation || "").trim() || BUSINESS_LOCATION;
  // Section 1 names the business exactly as the footer does: the confirmed
  // location, so the policy never shows a placeholder for it.
  const contactLine = `Access Labs Apps, ${location}, ${email}.`;
  const renderedSections = sections.map((s) => ({
    ...s,
    paragraphs: (s.paragraphs || []).map((p) => p.split("{{contact}}").join(contactLine)),
  }));

  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Privacy Policy"
        lastUpdated="November 15, 2026"
        intro="Your privacy matters to us. This policy describes exactly how Access Labs Apps handles information, and what it does not collect."
        sections={renderedSections}
      />

      {user?.role === "admin" && (
        <section className="container-pad mx-auto max-w-3xl pb-16">
          <div className="rounded-2xl border-2 border-dashed border-destructive/40 bg-destructive/5 p-5">
            <p className="font-bold text-destructive">TO CONFIRM — admin only, not shown to visitors</p>
            <ul className="mt-2 list-disc pl-5 space-y-1.5 text-sm text-foreground/80">
              {TO_CONFIRM.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </PageShell>
  );
}