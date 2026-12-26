import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { HelpCircle } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { applySeo, canonicalUrl } from "@/lib/seo";

// The questions families actually ask, in one place. Every answer repeats a fact
// the site already states elsewhere — the membership plans, the redeem page, the
// privacy and refund policies, the Read for Me page — and each one links to the
// page it came from. Nothing here is a new claim, a price or a promise.
export const FAQS = [
  {
    q: "What is free, and what is Reader?",
    a: "Free gives you three read-along books free forever, and you can browse the whole library. Free includes 1 child profile. Reader ($6.99 a month) unlocks every read-along book and every Read for Me edition, with new stories as they release, and includes 2 child profiles. Family Plus ($12.99 a month) adds every printable pack, including the paid packs and the safety sheets, and includes 4 child profiles.",
    link: { to: "/membership", label: "See the plans" },
  },
  {
    q: "How does the 7-day free trial work?",
    a: "Enter the code READFREE7 on the redeem page. You get 7 days of every story, free, with no card and no account needed.",
    link: { to: "/redeem", label: "Redeem a code" },
  },
  {
    q: "What is a Read for Me edition?",
    a: "A Read for Me edition is a book that reads itself aloud: every page is narrated, you can choose from five voices and three speeds, and the words highlight as they are read.",
    link: { to: "/read-for-me", label: "How Read for Me works" },
  },
  {
    q: "Which devices work?",
    a: "Any device with a web browser: a phone, a tablet, a laptop or a classroom projector. There is nothing to install.",
    link: { to: "/books", label: "Open the library" },
  },
  {
    q: "What do you store about my child?",
    a: "A child profile holds three things and nothing else: a nickname the parent types, an avatar chosen from a fixed set of illustrations, and an age band. There is no field for a child's email, full name, photograph, birthday, school or location.",
    link: { to: "/privacy", label: "Read the Privacy Policy" },
  },
  {
    q: "How do I cancel or get a refund?",
    a: "Cancel any time from your account page; your access continues to the end of the period you paid for. We do not give partial refunds for the unused part of a period, but a paid download that is faulty or not as described is refunded within 14 days of purchase.",
    link: { to: "/refund", label: "Read the Refund Policy" },
  },
  {
    q: "When am I charged?",
    a: "When you join, and then at the same interval until you cancel.",
  },
  {
    q: "Where do I manage my membership?",
    a: "Your account page shows your plan, your next payment date and every payment, and is where you cancel.",
    link: { to: "/account", label: "Open your account" },
  },
  {
    q: "Can I buy a paperback?",
    a: "Paperbacks are sold on Amazon, and each book page links to its own listing. The eBook and read-along are sold here on the site.",
  },
  {
    q: "Do you have classroom pricing?",
    a: "Yes. A classroom licence covers one teacher and up to 35 students, who join with a class code and a nickname, with books assigned and class progress shown. Ask for classroom pricing from the teachers page and we will reply with it.",
    link: { to: "/teachers", label: "For teachers" },
  },
];

export default function Faq() {
  const { setting, loading } = useSiteSetting();

  useEffect(() => {
    applySeo({
      title: "Frequently asked questions",
      description:
        "What is free and what the Reader plan adds, how the 7-day free trial works, what a Read for Me edition is, which devices work, what a child profile stores, cancelling and refunds, and classroom pricing.",
      path: "/faq",
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        url: canonicalUrl("/faq"),
        mainEntity: FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    });
  }, []);

  return (
    <PageShell setting={setting} mainClassName="py-12 md:py-16">
      <div className="container-pad mx-auto max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
          <HelpCircle className="w-3.5 h-3.5" strokeWidth={2} /> Questions families ask
        </span>
        <h1 className="mt-5 text-4xl font-extrabold text-foreground md:text-5xl">Frequently asked questions</h1>
        <p className="mt-3 text-muted-foreground">
          What is free, how the membership and the free week work, what a child profile stores, and
          where to buy a paperback.
        </p>

        {loading ? (
          <div className="mt-8 h-40 animate-pulse rounded-2xl bg-muted" />
        ) : (
          <dl className="mt-8 space-y-4">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-2xl border border-border bg-card p-5">
                <dt className="font-bold text-foreground">{item.q}</dt>
                <dd className="mt-1.5 text-sm text-muted-foreground">
                  {item.a}
                  {item.link && (
                    <>
                      {" "}
                      <Link to={item.link.to} className="font-semibold text-primary hover:underline">
                        {item.link.label}
                      </Link>
                      .
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <p className="mt-8 text-sm text-muted-foreground">
          Still stuck?{" "}
          <Link to="/contact" className="font-semibold text-primary hover:underline">
            Send us a message
          </Link>{" "}
          and we will answer it.
        </p>
      </div>
    </PageShell>
  );
}