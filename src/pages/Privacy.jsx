import React from "react";
import { applySeo } from "@/lib/seo";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import LegalPage from "@/components/legal/LegalPage";
import { BUSINESS_EMAIL } from "@/lib/businessLine";

// The membership's own name, as the /membership page sells it today (that page
// prints the plan record's name). Update this one constant if the plan is
// renamed, so the policy never names a plan the site no longer offers.
const MEMBERSHIP_PLAN_NAME = "Reader";

// "Delete my data" does exactly this and no more. These two sentences are used
// everywhere the policy describes it, so the lists can never drift apart.
const DELETE_MY_DATA_DOES =
  "\"Delete my data\" in Settings removes every record your account owns: your parent profile and its consent record, your child reading profiles and everything recorded against them (reading progress, activity, scheduled sessions, finished books, favourites and badges), your reader settings, quiz results, Learn to Read progress, weekly summaries, discussion answers, your own narration recordings, the storybooks you uploaded and their pages, saved printables, sick-day plans, the reviews you wrote, your email sign-ups and your parent-zone PIN.";
const DELETE_MY_DATA_DOES_NOT =
  "It keeps only what the law and your purchases require: payment and purchase receipts, your membership record and the book licences you bought, and gift orders you have already sent. It does not close the sign-in account itself; to close that, write to us from the address on the account.";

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
      "Access Labs Apps publishes children's stories, family safety tools and printables at www.accesslabsapps.com.",
      // The contact line: the business name, the town saved in Admin → Site and
      // the one email address. No street address and no phone number.
      "{{contact}}",
      "For anything to do with this policy, your account or your data, write to contact@accesslabsapps.com. A parent or guardian can also use the Contact page.",
      "This policy explains what we collect when an adult uses this site, why we collect it, how long we keep it, and how to have it removed or corrected.",
    ],
  },
  {
    heading: "2. What we collect from parents and other adults, form by form",
    paragraphs: [
      "An email address is the only thing every form here has in common. This is every form on the site that asks for one, what that form keeps, and how long we keep it.",
      "Purchase records are not a form: when you buy something we keep which item you bought, the amount and currency, the licence key that unlocks it, and its status (active, refunded or cancelled). Your card or bank details are entered on the payment provider's own page and never reach us.",
      "Every public form is also rate limited, so one person cannot flood it. That check keeps a one-way hash of the caller's network address, never the address itself, together with a counter that resets every hour.",
      "What we do not collect on this site: no child email address, full name, photograph, date of birth, school or location, and this website never asks for your location. The only place a child is described at all is a child reading profile a parent creates, and it holds the three things listed in section 4 and nothing else: a nickname the parent types, an avatar chosen from a fixed set of illustrations, and an age band.",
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
    heading: "4. Children's privacy",
    paragraphs: [
      "This site is for parents, guardians, teachers and other adults. Children do not create accounts and do not sign in. A parent can create up to four child reading profiles inside their own account, and every page is designed to be used by that adult with the child.",
      "A child profile holds three things and nothing else: a nickname the parent types (up to 24 characters), a picture chosen from a fixed set of illustrations already printed in our books, and an age band chosen from the bands our book catalogue already uses. A profile has no email address, no full name, no photograph, no date of birth, no gender, no school and no location, and there is no field in the app that can store any of them. A child's exact age is never asked for, on a profile or on a waitlist.",
      "What reading activity is recorded against a profile: which books it has opened and the page it reached, which stories it has finished, the reading sessions a parent scheduled for it, the books a parent saved as its favourites, and the badges it has earned. All of it stays inside the parent's own account; only that parent and our administrators can see it.",
      "Badges stay private to the profile that earned them. They are never shown on a public page, never shared, and no page here can share one to another site.",
      "A parent can delete a child profile and its history in one step: a single action, with a confirmation that lists what will go, deletes the profile together with its reading progress, sessions, finished books, favourites and badges. Nothing else in the account is touched.",
      "Leaving a child's profile in the reader asks for the parent's PIN only if the parent has already set one. If no PIN is set, switching back to the parent view takes one click, and the reader says so.",
      "We do not knowingly collect personal information from a child under 13. Beyond a nickname and an age band chosen by a parent, there is no field on this site that asks a child for their name, birthday, photograph, school or location.",
      "Two things a parent may choose to save, and both stay in the parent's own account: a recording of a child reading aloud, and a storybook PDF the parent uploads. Only that account and our administrators can see them.",
      "If we learn that a child under 13 has given us personal information, we delete it. Write to contact@accesslabsapps.com and we will confirm what is held, delete the child's information, and tell you when it is done — normally within 30 days. We will not require the child to give us more information to make the request.",
      "A parent can review and delete a child's information without contacting us: the Reading Dashboard lists every child profile and deletes one, with its reading history, in a single step.",
      DELETE_MY_DATA_DOES,
      DELETE_MY_DATA_DOES_NOT,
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
        ["Child reading profiles — nickname, avatar, age band and the reading activity recorded against them", "Until the parent deletes the profile, or the account is deleted."],
        ["Narration recordings — the audio a parent records for a book", "Until the parent deletes their data in Settings, or the account is deleted."],
        ["Uploaded storybooks — the PDF a parent uploads, and its pages", "Until the parent deletes their data in Settings, or the account is deleted."],
        ["Saved sheets — filled-in printables kept on the profile", "Until the parent deletes the sheet, or the account is deleted."],
        ["Purchase records — order confirmation, licence keys, amount paid", "7 years, because tax records must be kept."],
        ["Email list — newsletter, starter pack, bookplate, Practice Stars chart and notify-me addresses", "Until the person unsubscribes."],
        ["Contact messages", "24 months from the message."],
        ["School quote requests", "24 months from the request."],
        ["Gift records — buyer, recipient and gift message", "12 months after the gift is sent."],
        ["App waitlists — SafeCircle, Health Plan 360, Nutri Plan 360", "Until that app opens, or until the person asks to be removed."],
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
      "Saved content: a filled-in sheet can be deleted from My Printables while you are signed in, and \"Delete my data\" removes your recordings and the storybooks you uploaded along with everything else your account holds.",
      DELETE_MY_DATA_DOES,
      DELETE_MY_DATA_DOES_NOT,
      "To close the account itself, write to contact@accesslabsapps.com from the address on the account and ask us to delete it; we will confirm once it is done, normally within 30 days.",
      `We keep a purchase record for as long as tax and accounting law requires, and then delete it. Book licences stay as the Refund Policy sets out, and a ${MEMBERSHIP_PLAN_NAME} membership runs until it is cancelled or refunded.`,
      "Changes to this policy are posted on this page with a new \"Last updated\" date.",
    ],
  },
];

const TO_CONFIRM = [
  "Business location: the owner's own location, Frisco, Texas 75035, is saved in Admin → Site and printed in the footer, on the Contact page, beside the checkout's seller line, in section 1 here and in the Organization structured data. It carries no street address and no phone number. Say if that should change.",
  "Retention periods that are commitments rather than anything the app enforces: contact messages 24 months, school quote requests 24 months, gift records 12 months after the gift is sent, app waitlists until the app opens. Confirm these numbers or tell us what to use.",
  "\"Delete my data\" removes a parent's recordings and uploaded storybooks, but the image and audio files behind them stay in the site's file storage, which has no delete call. Say if you want those files cleared by hand after a deletion, or left as they are.",
  "The membership is named in the policy as \"" + MEMBERSHIP_PLAN_NAME + "\", because that is the plan the /membership page sells today. If the plan is renamed, update MEMBERSHIP_PLAN_NAME in the policy file.",
  "Legal review of child data wording — sections 2 and 4 describe a child profile as a nickname, an avatar and an age band chosen by a parent, with no child email, full name, photo, birthday, school or location. A lawyer must review that wording before it is relied on.",
  "Section 5 (SafeCircle): the app is not open. The description of location handling, who sees it, the 30-day history and the deletion route are written from the app's published description and must be checked against the shipped app before it launches.",
  "Section 6 retention: the 7-year purchase retention holds, and the 14-month analytics retention and the 30-day SafeCircle history are commitments to confirm.",
  "Section 3: the site's own events are held until Accept. Page-view counts are collected by the platform that hosts the site — confirm with Base44 whether the saved consent signal holds those back too.",
  "Payment wording in section 2: purchases run through Base44 Payments, and no product currently uses an outside checkout link. Terms and Refund now name Base44 Payments too. Re-check if an outside checkout link is ever added.",
  "Final wording to be reviewed against the amended COPPA Rule.",
];

export default function Privacy() {
  React.useEffect(() => {
    applySeo({
      title: "Privacy Policy",
      description:
        "What we collect from adults form by form, the analytics we use, children's privacy, SafeCircle location data, and how long we keep each record.",
      path: "/privacy",
    });
  }, []);
  const { setting, loading } = useSiteSetting();
  const { user } = useAuth();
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