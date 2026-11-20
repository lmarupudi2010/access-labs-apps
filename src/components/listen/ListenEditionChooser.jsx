import React from "react";
import { Image } from "@/components/ui/image";
import { Headphones, Languages } from "lucide-react";
import { LISTEN_EDITIONS } from "@/lib/listenEdition";

// The one printed QR code that two editions share: which language would you
// like to listen in? Two large buttons, so it works with a thumb on a phone.
export default function ListenEditionChooser({ english, telugu, onChoose }) {
  const cover = english?.coverImageUrl || telugu?.coverImageUrl || "";
  const title = english?.title || telugu?.title || "Life of Positive Thinking and Growth";

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
          <Headphones className="w-3.5 h-3.5" strokeWidth={2} /> Free listening
        </span>

        {cover && (
          <Image
            src={cover}
            alt={`Cover of ${title}`}
            className="mt-6 mx-auto h-[34vh] max-h-[300px] w-auto rounded-xl shadow-lg"
            fittingType="fit"
          />
        )}

        <h1 className="mt-6 text-2xl font-extrabold leading-tight">{title}</h1>
        <p className="mt-2 text-muted-foreground">
          This book comes in two languages. Which one would you like to listen to?
        </p>

        <div className="mt-7 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => onChoose("en")}
            className="min-h-[56px] w-full rounded-xl bg-primary px-5 text-base font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            {LISTEN_EDITIONS.en.label}
          </button>
          <button
            type="button"
            onClick={() => onChoose("te")}
            className="min-h-[56px] w-full rounded-xl border-2 border-primary px-5 text-base font-bold text-primary transition-colors hover:bg-primary/10"
          >
            {LISTEN_EDITIONS.te.label}
          </button>
        </div>

        <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Languages className="w-3.5 h-3.5" strokeWidth={1.75} />
          We&apos;ll remember your choice for next time.
        </p>
      </div>
    </div>
  );
}