import React, { useEffect, useState } from "react";
import { Image } from "@/components/ui/image";
import { resolveImage, imageAlt } from "@/lib/recordImage";
import { sizedImageUrl } from "@/lib/coverUrl";

// One record image, drawn the same way everywhere: the field is resolved rather
// than named, the frame is filled with object-cover, below-the-fold art is lazy,
// and a record with no art (or art that fails to load) gets a styled placeholder
// carrying the record's title instead of an empty box or a broken-image icon.
//
// The caller owns the frame (its aspect ratio, rounding and overlays); this
// renders inside it at full size. A `contain` picture is never cropped by the
// image pipeline either, so art whose shape differs from its frame — the square
// Ask Tota covers in the site's portrait book frames — is shown whole.
export default function RecordImage({
  record,
  src,
  title = "",
  kind = "preview",
  alt,
  icon: Icon,
  fit = "cover",
  className = "",
  priority = false,
}) {
  const [failed, setFailed] = useState(false);
  // A URL handed in directly goes through the same rewrite, so a cover passed as
  // a raw app file address is sized by the pipeline instead of downloading the
  // full-size original.
  const image = resolveImage(record) || sizedImageUrl(src);

  // A new cover is a new check. A failed load on the previous address must not
  // keep the next book's cover hidden.
  useEffect(() => {
    setFailed(false);
  }, [image]);

  if (!image || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-primary/10 via-accent/10 to-primary/5 p-3 text-center ${className}`}
      >
        {Icon ? <Icon className="h-7 w-7 shrink-0 text-primary/40" strokeWidth={1.5} aria-hidden="true" /> : null}
        <span className="line-clamp-3 text-[11px] font-semibold leading-snug text-foreground/60">
          {title || "Picture coming soon"}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={image}
      alt={alt || imageAlt(title, kind)}
      fittingType={fit === "contain" ? "fit" : "fill"}
      quality={90}
      className={`h-full w-full ${fit === "contain" ? "object-contain" : "object-cover"} object-center ${className}`}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}