import React from "react";
import { BookOpen } from "lucide-react";
import RecordImage from "@/components/shared/RecordImage";
import { resolveImage } from "@/lib/recordImage";

// One book cover, drawn the same way everywhere. Pass the whole record (`record`)
// and the cover is resolved whatever the entity calls the field; `src` stays
// supported for callers that already hold a URL. Every cover is mounted on the
// same parchment frame (see .cover-frame), so the whole collection is framed
// alike, and the cover is fitted inside it, so artwork is never cropped,
// stretched or squashed. A book with no cover gets a placeholder carrying its
// title.
//
// The author in the cover's label is read from the book record every time it is
// drawn, so a cover never names an author the record no longer credits.
export default function BookCover({
  record,
  src,
  title = "",
  alt,
  className = "",
  imgClassName = "",
  zoom = false,
}) {
  const resolved = resolveImage(record) || (typeof src === "string" && src.trim() ? src.trim() : null);

  // One wording for every cover on the site: "Cover of {Title} by {Author}",
  // both taken from the book record so the author is never dropped.
  const bookTitle = (title || record?.title || "").trim();
  const bookAuthor = (record?.author || "").trim();
  const coverAlt = bookTitle
    ? `Cover of ${bookTitle}${bookAuthor ? ` by ${bookAuthor}` : ""}`
    : typeof alt === "string" && alt.trim()
      ? alt.trim()
      : "Book cover";

  return (
    <div className={`cover-frame relative w-full h-full overflow-hidden ${className}`}>
      <RecordImage
        src={resolved}
        alt={coverAlt}
        title={bookTitle || (typeof alt === "string" ? alt.replace(/^Cover of\s*/i, "") : "")}
        kind="cover"
        fit="contain"
        icon={BookOpen}
        className={`${zoom ? "transition-transform duration-500 group-hover:scale-[1.04]" : ""} ${imgClassName}`}
      />
    </div>
  );
}