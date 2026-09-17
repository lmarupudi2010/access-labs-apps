import React from "react";
import { ShieldCheck, Users, HeartHandshake, Smartphone, Brain } from "lucide-react";
import { splitBar } from "@/lib/homeUtils";

const ICONS = [ShieldCheck, Users, HeartHandshake, Smartphone, Brain];

export default function TrustBar({ setting }) {
  const items = splitBar(setting?.trustBar, "·");
  if (items.length === 0) {
    return (
      <section className="border-y border-border bg-secondary/40">
        <div className="container-pad mx-auto max-w-pad py-6 text-center text-sm text-muted-foreground/50">
          —
        </div>
      </section>
    );
  }
  return (
    <section className="border-y border-border bg-secondary/40">
      <div className="container-pad mx-auto max-w-pad py-6">
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
          {items.map((item, i) => {
            const Icon = ICONS[i % ICONS.length];
            return (
              <div key={i} className="flex items-center gap-2.5 text-foreground/80">
                <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" strokeWidth={2} />
                </span>
                <span className="text-sm font-semibold">{item}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}