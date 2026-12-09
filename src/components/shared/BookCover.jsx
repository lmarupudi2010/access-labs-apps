import React from "react";
import { BookOpen } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import { resolveImage } from "@/lib/recordImage";
import { authorCreditName } from "@/lib/authors";

// One book cover, drawn the same way everywhere. Pass the whole record (`record`)
// and the cover is resolved whatever the entity calls the field; `src` stays
// supported for callers that already hold a URL. The frame decides the shape and
// the whole cover is fitted inside it, so cover art is never cropped, stretched
// or squashed. A book with no cover gets a placeholder carrying its title.
export default function BookCover({
  record,
  src,
  title = "",
  alt,
  className = "",
  imgClassName = "",
  zoom = false,
  priority = false,
}) {
  const resolved = resolveImage(record) || (typeof src === "string" && src.trim() ? src.trim() : null);

  // One wording for every cover on the site: "Cover of {Title} by {Author}",
  // both taken from the book record so the author is never dropped.
  const bookTitle = (title || record?.title || "").trim();
  const bookAuthor = authorCreditName(record?.author);
  const coverAlt = bookTitle
    ? `Cover of ${bookTitle}${bookAuthor ? ` by ${bookAuthor}` : ""}`
    : typeof alt === "string" && alt.trim()
      ? alt.trim()
      : "Book cover";

  return (
    <div className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}>
      <RecordImage
        src={resolved}
        alt={coverAlt}
        title={bookTitle || (typeof alt === "string" ? alt.replace(/^Cover of\s*/i, "") : "")}
        kind="cover"
        fit="contain"
        icon={BookOpen}
        priority={priority}
        className={`${zoom ? "transition-transform duration-500 group-hover:scale-[1.04]" : ""} ${imgClassName}`}
      />
    </div>
  );
}