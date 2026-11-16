import React from "react";
import { Link } from "react-router-dom";
import { GraduationCap, BadgeCheck, HeartHandshake, ShieldCheck, ArrowRight } from "lucide-react";
import { hasText, parseFeatures } from "@/lib/homeUtils";

// Rotating marks for the credential cards: a qualification, a verified badge,
// a working-with-children mark and a safety mark. Plain order, so a card's icon
// never implies more than the line says.
const CREDENTIAL_ICONS = [GraduationCap, BadgeCheck, HeartHandshake, ShieldCheck];

// The author's professional background, in their own words, from Admin > Site.
// The section stands on the author's real role even before any credential line
// is filled in, and each line becomes a card of its own once it is — a trust
// block is only worth having if everything on it is true.
export default function AuthorExpertise({ authorName, role, credentials }) {
  const cards = parseFeatures(credentials).filter((c) => hasText(c.title));

  return (
    <section className="container-pad mx-auto max-w-pad py-8 md:py-12">
      <div className="rounded-3xl bg-secondary/50 border border-border p-8 md:p-12">
        <div className="grid lg:grid-cols-[1fr_auto] gap-8 items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
              <BadgeCheck className="w-3.5 h-3.5" /> Expertise &amp; credentials
            </span>
            <h2 className="mt-4 text-2xl md:text-3xl font-extrabold text-foreground text-balance">
              The experience behind every story
            </h2>
            <p className="mt-3 text-muted-foreground leading-relaxed">
              {cards.length > 0
                ? "The professional background behind this library — so you know exactly who is writing for your child, and on what footing."
                : "Who writes for your child, and the standards every book, printable and family tool is held to."}
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-card border border-border text-foreground font-semibold hover:bg-muted transition-colors shrink-0"
          >
            Ask a question <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {cards.length > 0 ? (
          <div className="mt-10 grid sm:grid-cols-2 gap-5">
            {cards.map((c, i) => {
              const Icon = CREDENTIAL_ICONS[i % CREDENTIAL_ICONS.length];
              return (
                <div key={i} className="rounded-2xl bg-card border border-border p-6 soft-shadow">
                  <span className="w-11 h-11 rounded-xl bg-accent/15 text-accent-foreground flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" strokeWidth={2} />
                  </span>
                  <div className="font-bold text-foreground text-lg leading-snug">{c.title}</div>
                  {hasText(c.desc) && (
                    <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{c.desc}</p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          hasText(role) && (
            <div className="mt-10 rounded-2xl bg-card border border-border p-6 md:p-8 soft-shadow flex items-start gap-4">
              <span className="w-11 h-11 shrink-0 rounded-xl bg-accent/15 text-accent-foreground flex items-center justify-center">
                <GraduationCap className="w-5 h-5" strokeWidth={2} />
              </span>
              <div>
                <div className="font-bold text-foreground text-lg leading-snug">{role}</div>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  {authorName} writes and illustrates the library on this site.
                </p>
              </div>
            </div>
          )
        )}
      </div>
    </section>
  );
}