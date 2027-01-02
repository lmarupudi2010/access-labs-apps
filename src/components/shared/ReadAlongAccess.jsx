import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { digitalPriceOf, formatUsd } from "@/lib/bookPrices";
import { usePreviewCountry } from "@/lib/previewMode";
import { bookCheckoutHref } from "@/lib/checkoutLinks";
import { promoPassToken } from "@/lib/promoPass";
import { bookSaleBlocked } from "@/lib/bookSaleReady";

// One main action on a book page. A reader who can open the book sees Read now.
// A locked book offers Read with a plan, then Buy this book. The first pages
// stay a link. A book whose reader has no pages is not offered for sale.
export default function ReadAlongAccess({ book, pending = false }) {
  const { isAuthenticated } = useAuth();
  const [state, setState] = useState("checking");
  const [readerReady, setReaderReady] = useState(true);
  const previewCountry = usePreviewCountry();

  const checkAccess = useCallback(async () => {
    if (!book) return;
    if (book.readAlongEnabled === false) {
      setState("disabled");
      return;
    }
    setState("checking");
    try {
      const res = await base44.functions.invoke("verifyBookAccess", {
        bookId: book.id,
        previewVisitor: !!previewCountry,
        guestPassToken: promoPassToken(),
      });
      const blocked = await bookSaleBlocked(book.id, res.data);
      setReaderReady(!blocked);
      setState(res.data && res.data.hasAccess ? "accessible" : "locked");
    } catch {
      setState("locked");
    }
  }, [book, previewCountry]);

  useEffect(() => {
    checkAccess();
  }, [checkAccess]);

  if (pending || state === "checking") {
    return (
      <span className="inline-flex min-h-[44px] items-center gap-2 px-5 py-3 rounded-xl bg-muted text-muted-foreground font-semibold">
        <Loader2 className="w-5 h-5 animate-spin" /> Checking access…
      </span>
    );
  }

  if (state === "disabled" || !readerReady) {
    return (
      <p className="text-sm font-semibold text-muted-foreground">
        This book is not ready to open yet.
      </p>
    );
  }

  const price = digitalPriceOf(book);
  const priceLabel = price ? formatUsd(price) : "";
  const sampleTo = `/read-along/${book.id}?sample=half`;
  const pageCount = Number(book.pageCount);
  // A book with a recorded page count of zero and no edition has no sample.
  const hasSample =
    (Number.isFinite(pageCount) && pageCount > 0) ||
    book.hasReadForMe === true ||
    String(book.readAlongUrl || "").trim() !== "" ||
    !Number.isFinite(pageCount);

  if (state === "accessible") {
    return (
      <div className="space-y-2">
        <Link
          to={`/read-along/${book.id}`}
          className="inline-flex min-h-[44px] items-center gap-2 px-5 py-3 bg-primary text-primary-foreground font-semibold rounded-xl hover:bg-primary/90"
        >
          <Headphones className="w-5 h-5" /> Read now
        </Link>
        {hasSample && (
          <div>
            <Link to={sampleTo} className="text-sm font-semibold text-primary underline underline-offset-2">
              Read first pages
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/membership"
          className="inline-flex min-h-[44px] items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90"
        >
          Read with a plan
        </Link>
        {!book.isFree && (
          <Link
            to={bookCheckoutHref(book.id)}
            data-testid="buy-button"
            className="inline-flex min-h-[44px] items-center gap-2 px-5 py-3 rounded-xl border border-border bg-card font-semibold text-foreground hover:border-primary"
          >
            Buy this book{priceLabel ? ` ${priceLabel}` : ""}
          </Link>
        )}
      </div>
      {hasSample && (
        <Link to={sampleTo} className="text-sm font-semibold text-primary underline underline-offset-2">
          Read first pages
        </Link>
      )}
      {!isAuthenticated && (
        <p className="text-sm text-muted-foreground">
          Already bought it?{" "}
          <Link to="/login" className="font-semibold text-primary underline underline-offset-2">
            Sign in
          </Link>
        </p>
      )}
    </div>
  );
}
