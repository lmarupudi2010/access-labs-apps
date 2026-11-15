import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import DataPromise from "@/components/shared/DataPromise";

// The single privacy line on the home page. It claims only what the Privacy
// Policy sets out — no "no trackers", no "we collect nothing" absolutes.
// `bare` renders the line alone, for the one block that pairs it with the
// starter signup.
export default function PrivacyNote({ variant = "section" }) {
  const line = (
    <div className="flex items-start gap-3">
      <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-1" strokeWidth={2} />
      <p className="text-sm text-muted-foreground leading-relaxed">
        <DataPromise /> A child profile holds only a nickname, an avatar and an age band chosen by a
        parent — no child email, full name, photo, birthday, school or location.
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