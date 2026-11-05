import React from "react";
import { namedContacts } from "@/config/emergencyContacts";

// A small live look at what the printed list will say, so the family can check
// the numbers before they print anything.
export default function ContactPreview({ values, contacts, emergency }) {
  const filled = namedContacts(contacts);

  return (
    <div className="rounded-2xl border border-border bg-card p-5 soft-shadow">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
        On the fridge
      </p>
      <h3 className="mt-2 font-display text-xl font-extrabold text-foreground leading-tight">
        {(values.family_name || "").trim() || "Our Family Emergency Contacts"}
      </h3>

      {emergency.length > 0 ? (
        <div className="mt-3 rounded-xl bg-coral/10 px-3 py-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-coral">
            In an emergency
          </p>
          {emergency.map((number) => (
            <p key={number.key} className="text-sm font-bold text-foreground">
              {number.label}: {number.value}
            </p>
          ))}
        </div>
      ) : null}

      <ul className="mt-3 divide-y divide-border">
        {filled.length === 0 ? (
          <li className="py-2 text-sm text-muted-foreground">
            The people you add will appear here.
          </li>
        ) : (
          filled.map((contact) => (
            <li key={contact.id} className="flex items-baseline justify-between gap-3 py-2">
              <span className="text-sm text-foreground">
                {contact.name || contact.relationship}
              </span>
              <span className="text-sm font-bold text-primary">{contact.phone}</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}