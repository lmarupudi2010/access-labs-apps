import React from "react";
import { GraduationCap, BadgeCheck, HeartHandshake, ShieldCheck } from "lucide-react";
import { hasText, parseFeatures } from "@/lib/homeUtils";

// Rotating marks for the credential cards: a qualification, a verified badge,
// a working-with-children mark and a safety mark. Plain order, so a card's icon
// never implies more than the line says.
const CREDENTIAL_ICONS = [GraduationCap, BadgeCheck, HeartHandshake, ShieldCheck];

// The author's own expert background, in their words, from Admin > Site.
// Renders nothing at all until real credentials are filled in — a trust section
// is only worth having if every line on it is true.
export default function AuthorCredentials({ text }) {
  const credentials = parseFeatures(text).filter((c) => hasText(c.title));
  if (!credentials.length) return null;

  return (
    <section className="container-pad mx-auto max-w-pad py-6 md:py-10">
      <div className="rounded-3xl bg-secondary/50 border border-border p-8 md:p-12">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
            <BadgeCheck className="w-3.5 h-3.5" /> Expert background
          </span>
          <h2 className="mt-4 text-2xl md:text-3xl font-extrabold text-foreground text-balance">
            Professional background &amp; credentials
          </h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            The experience behind every story, printable and family tool — so you know who is
            writing for your child.
          </p>
        </div>

        <div className="mt-10 grid sm:grid-cols-2 gap-5">
          {credentials.map((c, i) => {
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
      </div>
    </section>
  );
}