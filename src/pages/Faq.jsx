import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { HelpCircle } from "lucide-react";
import PageShell from "@/components/layout/PageShell";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { applySeo, canonicalUrl } from "@/lib/seo";

// The questions families actually ask, in one place: the membership answers the
// plan page already gives, plus the free-week code, the free titles and where
// paperbacks are sold. The same list is published as FAQPage structured data, so
// a search result can show the answers directly.
export const FAQS = [
  {
    q: "Can I cancel any time?",
    a: "Yes. Cancel any time from your account page; access continues to the end of the period you paid for.",
  },
  {
    q: "When am I charged?",
    a: "When you join, and then at the same interval until you cancel.",
  },
  {
    q: "What about refunds?",
    a: "We do not give partial refunds. Cancel any time and you keep access until the end of the period you have paid for.",
    link: { to: "/refund", label: "Read the Refund Policy" },
  },
  {
    q: "Where do I manage my membership?",
    a: "Your account page shows your plan, your next payment date and every payment, and is where you cancel.",
    link: { to: "/account", label: "Open your account" },
  },
  {
    q: "How do I get the free week?",
    a: "Enter the code READFREE7 on the redeem page. You get 7 days of every story, free, with no card and no account needed.",
    link: { to: "/redeem", label: "Redeem a code" },
  },
  {
    q: "Are any books free?",
    a: "Yes. A few titles are free to read, for everyone, member or not. They are marked Free in the library.",
    link: { to: "/books?price=free", label: "See the free books" },
  },
  {
    q: "Can I buy a paperback?",
    a: "Paperbacks are sold on Amazon, and each book page links to its own listing. The eBook and read-along are sold here on the site.",
  },
];

export default function Faq() {
  const { setting, loading } = useSiteSetting();

  useEffect(() => {
    applySeo({
      title: "Questions families ask",
      description:
        "Answers about the read-along membership: cancelling, billing, refunds, the free week with READFREE7, free books and paperbacks on Amazon.",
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
          How the read-along membership works, how the free week works, and where to buy a paperback.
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