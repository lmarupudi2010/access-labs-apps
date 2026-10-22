import React from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import WeeklyPrintableGate from "@/components/printables/WeeklyPrintableGate";
import SafetyDownloadButton from "@/components/safety/SafetyDownloadButton";
import { ageLabel, formatLabel } from "@/lib/safetyPrintables";

// The one printable flagged is_weekly_free, offered in exchange for an email
// address and explicit consent. The page only renders this module when a
// printable is actually flagged, and the file shown straight after signup is
// the real A4 colour PDF.
export default function WeeklySafetyFree({ record }) {
  return (
    <section className="rounded-3xl border border-coral/25 bg-card soft-shadow overflow-hidden">
      <div className="grid md:grid-cols-[300px_1fr]">
        <div className="h-56 md:h-full bg-muted">
          {record.preview_image ? (
            <Image
              src={record.preview_image}
              alt={`${record.title} preview`}
              className="w-full h-full object-cover object-top"
              fittingType="fill"
            />
          ) : null}
        </div>
        <div className="p-6 md:p-8">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-coral/10 text-coral">
            This week's free printable
          </span>
          <h2 className="mt-3 font-display text-2xl md:text-3xl font-extrabold text-foreground leading-tight">
            {record.title}
          </h2>
          <p className="mt-2 text-muted-foreground">{record.description}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {ageLabel(record)} · {formatLabel(record.format)}
          </p>
          <div className="mt-5">
            <WeeklyPrintableGate
              unlockedNode={
                <div className="mt-3">
                  <SafetyDownloadButton
                    record={record}
                    variant="a4_colour"
                    label="Download the printable"
                  />
                  <Link
                    to={`/safety-printables/${record.slug}`}
                    className="mt-3 block text-sm font-semibold text-primary hover:underline"
                  >
                    Other sizes and versions →
                  </Link>
                </div>
              }
            />
          </div>
        </div>
      </div>
    </section>
  );
}