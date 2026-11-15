import React from "react";
import { Facebook, Instagram, Linkedin, Youtube } from "lucide-react";
import { hasText } from "@/lib/homeUtils";

// Social links, shown only for the networks an admin has actually filled in on
// Admin > Site. An empty field renders nothing at all — a visitor never sees a
// placeholder or a dead icon. Every link opens in a new tab.
const NETWORKS = [
  { key: "facebookUrl", Icon: Facebook, label: "Facebook" },
  { key: "instagramUrl", Icon: Instagram, label: "Instagram" },
  { key: "linkedinUrl", Icon: Linkedin, label: "LinkedIn" },
  { key: "youtubeUrl", Icon: Youtube, label: "YouTube" },
];

export function filledSocialLinks(setting) {
  const s = setting || {};
  return NETWORKS.filter((n) => hasText(s[n.key])).map((n) => ({ ...n, url: s[n.key] }));
}

const TONES = {
  light:
    "bg-card border-border text-foreground/70 hover:bg-primary hover:text-primary-foreground hover:border-primary",
  dark:
    "bg-background/10 border-background/20 text-background/80 hover:bg-accent hover:text-accent-foreground hover:border-accent",
};

export default function SocialLinks({ setting, tone = "light", className = "" }) {
  const links = filledSocialLinks(setting);
  if (links.length === 0) return null;

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {links.map(({ url, Icon, label }) => (
        <a
          key={label}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${label} (opens in a new tab)`}
          title={label}
          className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors ${TONES[tone] || TONES.light}`}
        >
          <Icon className="w-5 h-5" strokeWidth={2} />
        </a>
      ))}
    </div>
  );
}