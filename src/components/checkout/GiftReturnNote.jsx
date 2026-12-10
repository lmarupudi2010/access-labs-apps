import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";

// What a paid gift says on the buyer's return page: who it is for, the day the
// email goes, and the book itself. Read from the gift record the buyer owns.
export default function GiftReturnNote({ giftId }) {
  const [gift, setGift] = useState(null);
  const [slug, setSlug] = useState("");

  useEffect(() => {
    let cancelled = false;
    base44.entities.GiftOrder.get(giftId)
      .then(async (row) => {
        if (cancelled || !row) return;
        setGift(row);
        const book = await base44.entities.Book.get(row.bookId).catch(() => null);
        if (!cancelled) setSlug(book?.slug || "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [giftId]);

  const sent = gift?.status === "sent";
  return (
    <div className="mt-3 space-y-2 text-sm text-muted-foreground">
      <p>
        {!gift
          ? "Your gift is paid for. We'll email it to the recipient on the day you chose."
          : sent
            ? `Your gift has been emailed to ${gift.recipientEmail}.`
            : `Your gift for ${gift.recipientEmail} is paid for. The email goes out on ${gift.sendDate}.`}
      </p>
      <p>
        The recipient opens the link in that email, signs in with that address, and the book is theirs
        to read.
      </p>
      {slug && (
        <Link to={`/books/${slug}`} className="font-semibold text-primary underline underline-offset-2">
          View the book
        </Link>
      )}
    </div>
  );
}