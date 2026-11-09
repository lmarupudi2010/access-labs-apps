import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

// The single privacy line on the home page. It claims only what the Privacy
// Policy sets out — no "no trackers", no "we collect nothing" absolutes.
// `bare` renders the line alone, for the one block that pairs it with the
// starter signup.
export default function PrivacyNote({ variant = "section" }) {
  const line = (
    <div className="flex items-start gap-3">
      <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-1" strokeWidth={2} />
      <p className="text-sm text-muted-foreground leading-relaxed">
        We don't sell personal data, and there are no ads in our stories. A child profile holds only
        a nickname, an avatar and an age band chosen by a parent — no child email, full name, photo,
        birthday, school or location. See how we handle data in our{" "}
        <Link to="/privacy" className="text-primary font-semibold underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );

  if (variant === "bare") return <div className="pt-5">{line}</div>;

  return (
    <section className="bg-background">
      <div className="container-pad mx-auto max-w-pad py-5">{line}</div>
    </section>
  );
}