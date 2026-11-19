import React from "react";
import { Image } from "@/components/ui/image";
import { sizedImageUrl } from "@/lib/coverUrl";

// One award, in two skins: the card shown on the page and the sheet that prints
// at US Letter. Same words in the same order, so what a parent sees is what
// prints. The print sheet is a copy for the printer only, so it is hidden from
// assistive technology.
export default function AwardCertificate({
  variant = "screen",
  name,
  photoUrl,
  bookTitle,
  coverUrl,
  giver,
  dateText,
}) {
  const print = variant === "print";
  return (
    <div className={print ? "award-sheet" : "award-card"} aria-hidden={print ? "true" : undefined}>
      <div className="award-frame">
        {coverUrl ? (
          <div className="award-cover">
            {/* The print copy loads eagerly: a lazy image inside the print-only
                sheet would not be fetched in time for the printer. */}
            {print ? (
              <img src={sizedImageUrl(coverUrl)} alt="" loading="eager" />
            ) : (
              <Image src={coverUrl} alt="" fittingType="fill" className="block w-full h-full" />
            )}
          </div>
        ) : null}
        <p className="award-kicker">This award is proudly given to</p>
        <p className="award-name">{name || "Child’s name"}</p>
        <div className="award-photo">
          {photoUrl ? (
            <img src={photoUrl} alt={`Photo of ${name || "the child"}`} />
          ) : (
            <span className="award-photo-empty">Add a photo</span>
          )}
        </div>
        <p className="award-for">for completing</p>
        <p className="award-title">{bookTitle}</p>
        {giver || dateText ? (
          <div className="award-meta">
            {giver ? <p>{giver}</p> : null}
            {dateText ? <p>{dateText}</p> : null}
          </div>
        ) : null}
        <p className="award-foot">Access Labs Apps</p>
      </div>
    </div>
  );
}