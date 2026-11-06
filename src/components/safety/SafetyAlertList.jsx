import React from "react";
import { Link } from "react-router-dom";
import { Wind, CloudRain, Sun, Flame, Snowflake, Umbrella, Zap, Phone, ShieldCheck } from "lucide-react";

const ICONS = {
  wind: Wind,
  rain: CloudRain,
  sun: Sun,
  flame: Flame,
  snow: Snowflake,
  umbrella: Umbrella,
  zap: Zap,
  phone: Phone,
};

// The "what to watch this month" list. Alerts carry the headline risk for the
// visitor's region and season; each one is a short read, never a scare.
export default function SafetyAlertList({ alerts = [] }) {
  if (!alerts.length) {
    return (
      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <p className="text-sm text-foreground/90 leading-relaxed">
          Nothing is flagged for where you are this month. The tips below are still worth a few
          minutes.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {alerts.map((alert) => {
        const Icon = ICONS[alert.icon] || ShieldCheck;
        return (
          <li
            key={alert.id}
            className="rounded-2xl border border-coral/25 bg-coral/5 p-5 flex items-start gap-3"
          >
            <span className="mt-0.5 inline-flex items-center justify-center w-9 h-9 rounded-xl bg-coral/10 text-coral shrink-0">
              <Icon className="w-4 h-4" />
            </span>
            <div>
              <h3 className="font-bold text-foreground leading-snug">{alert.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{alert.body}</p>
              {alert.to && (
                <Link to={alert.to} className="mt-2 inline-block text-sm font-semibold text-primary">
                  {alert.action}
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}