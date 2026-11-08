import React from "react";
import { Link } from "react-router-dom";

// The legal line under every sign-up form and at checkout. Both pages, always
// together, in one component so one can never be dropped and the other kept.
export default function LegalLinks({ className = "", tone = "light", action = "signing up" }) {
  const base = tone === "dark" ? "text-background/70" : "text-muted-foreground";
  const link =
    tone === "dark"
      ? "text-background underline underline-offset-2 hover:text-accent"
      : "text-primary underline underline-offset-2 hover:text-primary/80";

  return (
    <p className={`text-xs leading-relaxed ${base} ${className}`}>
      By {action} you agree to our{" "}
      <Link to="/terms" className={link}>
        Terms of Use
      </Link>{" "}
      and{" "}
      <Link to="/privacy" className={link}>
        Privacy Policy
      </Link>
      .
    </p>
  );
}