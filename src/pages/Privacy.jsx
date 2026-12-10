import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";
import { BUSINESS_EMAIL } from "@/lib/businessLine";

// The membership's own name, as the /membership page sells it today (that page
// prints the plan record's name). Update this one constant if the plan is
// renamed, so the policy never names a plan the site no longer offers.
const MEMBERSHIP_PLAN_NAME = "Reader";

// The date this policy was last reviewed against what the app actually stores.
const LAST_UPDATED = "December 10, 2026";

// "Delete my data" does exactly this and no more. These two sentences are used
// everywhere the policy describes it, so the lists can never drift apart.
const DELETE_MY_DATA_DOES =
  "\"Delete my data\" in Settings permanently removes your parent profile, its consent record, your reading progress, your reader preferences, your badges and your finished-books list.";
const DELETE_MY_DATA_DOES_NOT =
  "It does not remove child reading profiles (each one is deleted in the Reading Dashboard in one step, with its history), narration recordings, uploaded storybooks, purchase records, or the sign-in account itself. Those are handled as described below.";

// Every form on the site that asks for an email address, what it keeps, and how
// long that record is held.
// Two columns, so the list stays readable on a phone as well as a desktop.
const FORMS_TABLE = {
  columns: ["Form", "What we keep, and how long we keep it"],
  rows: [
    [
      "Create an account",
      "Your email address and a password, handled by the platform's own sign-in service, plus any profile details you choose to add. Held until the account is deleted.",
    ],
    [
      "Newsletter sign-up (footer and page sections)",
      "Your email address, the place you signed up from, the date you gave consent, an optional age band, and the tags that place you in the welcome sequence. Held until you unsubscribe.",
    ],
    [
      "Free starter pack (age-band sign-up)",
      "The same newsletter record: your email address, the age band you chose and the place you signed up. Held until you unsubscribe.",
    ],
    [
      "Free bookplate",
      "The same newsletter record: your email address and the place you signed up. No name is asked for. Held until you unsubscribe.",
    ],
    [
      "Free Practice Stars chart",
      "The same newsletter record: your email address and the date you gave consent. Held until you unsubscribe.",
    ],
    [
      "App waitlists — SafeCircle, Health Plan 360, Nutri Plan 360",
      "Your email address, which app you asked about, an optional age band, and the page you signed up from. No child's name, exact age, school or other detail. Held until that app opens, or until you ask us to remove it.",
    ],
    [
      "School quote request",
      "Your name, your school or district, your email address, how many children or teachers the licence covers, and your message. Held 24 months from the request.",
    ],
    [
      "Gift a book",
      "Your email address, the recipient's email address, your gift message and the date you chose. The recipient's address is used only to send that gift. Held 12 months after the gift is sent.",
    ],
    [
      "Contact form",
      "Your name, your email address, the subject and your message. Held 24 months from the message.",
    ],
    [
      "Notify-me and safety-alert sign-ups",
      "Your email address and the place you signed up from. Held until you unsubscribe.",
    ],
  ],
};

const sections = [
  {
    heading: "1. Who we are and how to reach us",
    paragraphs: [
      "Access Labs Apps publishes children's stories, family safety tools and printables at www.accesslabsapps.com. We are based in Frisco, Texas, in the United States.",
      // The contact line: the business name, the town saved in Admin → Site and
      // the one email address. No street address and no phone number.
      "{{contact}}",
      "For anything to do with this policy, your account or your data, write to contact@accesslabsapps.com. A parent or guardian can also use the Contact page.",
      `This policy explains what we collect when an adult uses this site, why we collect it, how long we keep it, and how to have it removed or corrected. It was last updated on ${LAST_UPDATED} and applies to this website and the apps we publish.`,
    ],
  },
  {
    heading: "2. What we collect from parents and other adults, form by form",
    paragraphs: [
      "An email address is the only thing every form here has in common. This is every form on the site that asks for one, what that form keeps, and how long we keep it.",
      "Purchase records are not a form: when you buy something we keep which item you bought, the amount and currency, the licence key that unlocks it, and its status (active, refunded or cancelled). Your card or bank details are entered on the payment provider's own page and never reach us.",
      "Every public form is also rate limited, so one person cannot flood it. That check keeps a one-way hash of the caller's network address, never the address itself, together with a counter that resets every hour.",
      "What we do not collect on this site: no child email address, full name, photograph, date of birth, school or location, and this website never asks for your location. The only place a child is described at all is a child reading profile a parent creates inside their own account; section 4 lists exactly what that profile holds, who can see it, how long we keep it and how it is deleted.",
    ],
    table: FORMS_TABLE,
  },
  {
    heading: "3. Analytics and cookies",
    paragraphs: [
      "Visitor tracking is a setting you control. Out of the box it is off: until you press Accept on the banner, this site records no page view, no device, no country, no referrer and no event of yours. You can switch it off again at any time.",
      "One tool records anything about a visit, and it waits for Accept: Base44 analytics, the analytics built into the platform that hosts this site. It records which page was viewed, the device type, the country and the referring site, and it receives the events we send it: a book being viewed, a printable being downloaded, and a newsletter, weekly-printable, free-chart or contact-form submission. It builds no advertising profile and does not follow you to other websites.",
      "Google Search Console is named for completeness, but it is not a visitor tool: it is Google's own report on how our pages appear in Google Search results. Our server asks Google for those totals, it sets no cookie in your browser, and it collects nothing from your visit.",
      "No advertising network, third-party analytics script or tracking pixel is loaded by this site.",
      "What is stored on your device: a sign-in session while you are logged in, your saved consent choice, your reader settings (theme, text size, voice), and an offline cache so pages you have already opened still work. The events this site sends itself — a book view, a download, a sign-up — are recorded only after you press Accept.",
      "How to opt out: press Decline on the cookie banner — analytics stays off and the site works exactly the same. You can change your mind at any time with \"Cookie settings\" in the footer, which reopens the banner. Your browser's tracking protection or a content blocker also blocks it.",
    ],
  },
  {
    heading: "4. Children's privacy: exactly what is stored, who sees it, and how it is deleted",
    paragraphs: [
      "This site is for parents, guardians, teachers and other adults. Children do not create accounts and do not sign in. A parent can create up to four child reading profiles inside their own account, and every page is designed to be used by that adult with the child.",
      "A child reading profile is the only place on this site where a child is described. This table is the complete list of what it holds and what happens to it.",
    ],
    table: {
      columns: ["About a child", "Exactly what we store"],
      rows: [
        [
          "What a profile holds",
          "A nickname the parent types (up to 24 characters), one picture chosen from the fixed set of illustrations already printed in our books, and an age band chosen from the bands our book catalogue already uses. If the parent uses them, it also holds a reading level from 1 to 12 placed by the placement check, the date that level was placed, a daily reading goal in minutes, and the books the parent pinned to or hid from the child's \"Up next\" path.",
        ],
        [
          "What is recorded as the child reads",
          "Which books were opened and the furthest page reached, how many minutes were read on each day, which books were finished, the reading sessions a parent scheduled, the books a parent saved as favourites, the badges earned, the weekly reading summary, and which Learn to Read phonics lessons were finished. Answers a child types into a book's thinking questions are saved to the parent's account, not to the child's profile.",
        ],
        [
          "Who can see it",
          "Only the parent account that created the profile, and our administrators. A profile and its history never appear on a public page, are never shared to another site, and badges are visible only to that parent. Classroom mode is separate: a student joins with a nickname and nothing else, and that class's teacher sees that nickname and its reading progress for their own class only.",
        ],
        [
          "How long we keep it",
          "Until the parent deletes the profile, or until the account is closed. Nothing is kept in a separate archive.",
        ],
        [
          "How it is deleted",
          "In one step in the Reading Dashboard. The confirmation lists what will go, and deleting the profile removes it together with its reading progress, reading sessions, finished books, favourites, badges, daily reading time, weekly summaries and Learn to Read lesson progress. Nothing else in the account is touched. When we close an account, we delete every profile and its history with it.",
        ],
        [
          "What is never stored",
          "No email address, full name, photograph, date of birth, gender, school or location. There is no field in the app that can hold any of them, and a child's exact age is never asked for, on a profile or on a waitlist.",
        ],
      ],
    },
    paragraphsAfter: [
      "Leaving a child's profile in the reader asks for the parent's PIN only if the parent has already set one. If no PIN is set, switching back to the parent view takes one click, and the reader says so.",
      "Two things a parent may choose to save, and both stay in the parent's own account rather than on a child profile: a recording of a child reading aloud, and a storybook PDF the parent uploads. Only that account and our administrators can see them. They are not removed when a child profile is deleted; write to contact@accesslabsapps.com and we will delete them, normally within 30 days.",
      "We do not knowingly collect personal information from a child under 13. Beyond the nickname, picture and age band a parent chooses, and the reading activity recorded against that profile, there is no field on this site that asks a child for their name, birthday, photograph, school or location.",
      "If we learn that a child under 13 has given us personal information, we delete it. Write to contact@accesslabsapps.com and we will confirm what is held, delete the child's information, and tell you when it is done, normally within 30 days. We will not require the child to give us more information to make the request.",
    ],
  },
  {
    heading: "5. SafeCircle and location data",
    paragraphs: [
      "This website never asks for your location, and no page here turns location on.",
      "SafeCircle is not open yet. It appears on the Apps page as coming soon, no family is using it, and nothing in this section happens on this site today. Everything below describes how the SafeCircle app will handle location when it launches.",
      "When it launches: a parent sets it up on their own device and gives consent there before any location is used, and a child's device is only added by that parent. Location will be used only while sharing is switched on, or when a check-in or an emergency alert is sent.",
      "What it will collect when it launches: the location the device reports at that moment, and the time of the update.",
      "Who will see it when it launches: only the family members the parent has invited to that circle. Our team does not look at it, except where a parent asks us for technical support.",
      "How long it will be kept when it launches: live location only while sharing or a check-in is active, and location history will be deleted after 30 days.",
      "How to turn it off and delete it once it launches: switch location sharing off in the SafeCircle app, which stops any further updates, and write to contact@accesslabsapps.com to have the stored history deleted.",
    ],
  },
  {
    heading: "6. How long we keep data",
    paragraphs: [
      "Different records are kept for different lengths of time, because some are needed long after you last visit the site. The full list of forms and what each one keeps is in section 2.",
    ],
    table: {
      columns: ["What we hold", "How long we keep it"],
      rows: [
        ["Account data — sign-in email, saved sheets, reading progress, preferences", "Until the account is deleted."],
        ["Child reading profiles — nickname, picture, age band, reading level, daily goal, pinned and hidden books, and the reading history recorded against them", "Until the parent deletes the profile, or the account is deleted."],
        ["Narration recordings — the audio a parent records for a book", "Until the parent asks us to delete the recording, or the account is deleted."],
        ["Uploaded storybooks — the PDF a parent uploads, and its pages", "Until the parent asks us to delete the file, or the account is deleted."],
        ["Saved sheets — filled-in printables kept on the profile", "Until the parent deletes the sheet, or the account is deleted."],
        ["Classroom records — a student's nickname and its reading progress", "While the class exists. A teacher can ask us to delete a class and its student records."],
        ["Purchase records — order confirmation, licence keys, amount paid", "7 years, because tax records must be kept."],
        ["Email list — newsletter, starter pack, bookplate, Practice Stars chart and notify-me addresses", "Until the person unsubscribes."],
        ["Contact messages", "24 months from the message."],
        ["School quote requests", "24 months from the request."],
        ["Gift records — buyer, recipient and gift message", "12 months after the gift is sent."],
        ["App waitlists — SafeCircle, Health Plan 360, Nutri Plan 360", "Until that app opens, or until the person asks to be removed."],
        ["Rate-limit counters — a one-way hash of the caller's network address and a counter", "One hour, then reset."],
        ["Analytics — page views, device type, country, referring site, events", "14 months."],
        ["SafeCircle location history — only once SafeCircle launches", "30 days, as the app is designed. No such record exists today."],
      ],
    },
  },
  {
    heading: "7. Your choices, deletion, and updates",
    paragraphs: [
      "Analytics: press Decline on the banner, or change your choice later with \"Cookie settings\" in the footer, which reopens it.",
      "Email: unsubscribe from the link in any email we send, or ask us to remove the address.",
      "Saved content: a filled-in sheet can be deleted from My Printables while you are signed in. Recordings and uploaded storybooks cannot be removed from a page yet — write to contact@accesslabsapps.com and we will delete them, normally within 30 days.",
      DELETE_MY_DATA_DOES,
      DELETE_MY_DATA_DOES_NOT,
      "To close the account itself, write to contact@accesslabsapps.com from the address on the account and ask us to delete it; we will confirm once it is done, normally within 30 days. When we close the account, we delete its child reading profiles and their history with it.",
      "You can ask us at any time for a copy of what we hold about you, to correct it, or to delete it. We answer every such request, normally within 30 days, and we do not charge for it.",
      `We keep a purchase record for as long as tax and accounting law requires, and then delete it. Book licences stay as the Refund Policy sets out, and a ${MEMBERSHIP_PLAN_NAME} membership runs until it is cancelled or refunded.`,
      `Changes to this policy are posted on this page with a new "Last updated" date. This policy was last updated on ${LAST_UPDATED}.`,
    ],
  },
];

export default function Privacy() {
  React.useEffect(() => {
    applySeo({
      title: "Privacy Policy",
      description:
        "What we collect from adults form by form, the analytics we use, exactly what child data is stored and who can see it, SafeCircle location data, and how long we keep each record.",
      path: "/privacy",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  if (loading) return <PageLoader />;

  // Contact details come from the site's own settings, so the policy always
  // names the address an admin has actually saved — never a typed one.
  const email = String(setting?.contactEmail || "").trim() || BUSINESS_EMAIL;
  // The business name, the town saved in Admin → Site (Frisco, Texas 75035) and
  // the email address. No street address and no phone number.
  const city = String(setting?.contactLocation || "").trim();
  const contactLine = city
    ? `Access Labs Apps · ${city} · ${email}`
    : `Access Labs Apps · ${email}`;
  const renderedSections = sections.map((s) => ({
    ...s,
    paragraphs: (s.paragraphs || []).map((p) => p.split("{{contact}}").join(contactLine)),
    paragraphsAfter: (s.paragraphsAfter || []).map((p) =>
      p.split("{{contact}}").join(contactLine)
    ),
  }));

  return (
    <PageShell setting={setting}>
      <LegalPage
        title="Privacy Policy"
        lastUpdated={LAST_UPDATED}
        showDraftBanner={false}
        intro="This policy describes exactly how Access Labs Apps handles information, what it keeps about a child, who can see it, and what it does not collect at all."
        sections={renderedSections}
      />
    </PageShell>
  );
}