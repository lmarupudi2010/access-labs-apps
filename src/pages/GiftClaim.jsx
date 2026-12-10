import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, BookOpen, Gift, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { Image } from "@/components/ui/image";

// The link in a gift email. It resolves the gift on the server, and once the
// recipient is signed in with the address it was sent to, the book is theirs.
const BUTTON =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-3 font-semibold transition-colors";

export default function GiftClaim() {
  const { token } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const [state, setState] = useState({ status: "loading" });
  const returnTo = encodeURIComponent(`/gift/${token}`);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    base44.functions
      .invoke("claimGift", { token })
      .then((res) => {
        if (cancelled) return;
        const data = (res && res.data) || {};
        if (data.claimed) setState({ status: "claimed", book: data.book });
        else if (data.signInRequired)
          setState({ status: "signin", book: data.book, recipient: data.recipient });
        else if (data.wrongAccount)
          setState({ status: "wrong", book: data.book, recipient: data.recipient });
        else if (data.reason === "unpaid") setState({ status: "unpaid", book: data.book });
        else setState({ status: "missing" });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "missing" });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (settingLoading) return <PageLoader />;

  const book = state.book;

  const cover = book ? (
    <div className="mx-auto w-40 overflow-hidden rounded-xl border border-border soft-shadow sm:w-48">
      <Image
        src={book.coverImageUrl}
        alt={`${book.title} cover`}
        className="aspect-[2/3] w-full object-cover"
        fittingType="fill"
      />
    </div>
  ) : null;

  return (
    <PageShell setting={setting}>
      <div className="container-pad mx-auto max-w-xl py-14">
        <div className="rounded-3xl border border-border bg-card p-6 text-center soft-shadow sm:p-9">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
            <Gift className="h-4 w-4" /> A gift for you
          </p>

          {state.status === "loading" && (
            <p className="mt-6 flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Opening your gift…
            </p>
          )}

          {state.status === "claimed" && book && (
            <>
              <h1 className="mt-3 font-display text-3xl font-extrabold text-foreground">
                {book.title} is yours
              </h1>
              <p className="mt-2 text-muted-foreground">
                It is unlocked on your account, so you can read it now and come back to it any time.
              </p>
              <div className="mt-6">{cover}</div>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Link to={`/read-along/${book.id}`} className={`${BUTTON} bg-accent text-accent-foreground hover:bg-accent/90`}>
                  <BookOpen className="h-5 w-5" /> Open the book
                </Link>
                {book.slug && (
                  <Link to={`/books/${book.slug}`} className={`${BUTTON} border border-border bg-background text-foreground hover:bg-muted`}>
                    About this book
                  </Link>
                )}
              </div>
            </>
          )}

          {state.status === "signin" && (
            <>
              <h1 className="mt-3 font-display text-3xl font-extrabold text-foreground">
                Sign in to open your gift
              </h1>
              <p className="mt-2 text-muted-foreground">
                This gift was sent to {state.recipient || "your email address"}. Sign in, or create a
                free account, with that address and {book ? book.title : "the book"} opens in your
                reader.
              </p>
              {book && <div className="mt-6">{cover}</div>}
              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Link to={`/login?returnTo=${returnTo}`} className={`${BUTTON} bg-primary text-primary-foreground hover:bg-primary/90`}>
                  Sign in
                </Link>
                <Link to={`/register?returnTo=${returnTo}`} className={`${BUTTON} border border-border bg-background text-foreground hover:bg-muted`}>
                  Create an account
                </Link>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Already signed up? Open this gift link again once you are signed in.
              </p>
            </>
          )}

          {state.status === "wrong" && (
            <>
              <h1 className="mt-3 font-display text-3xl font-extrabold text-foreground">
                This gift is for another address
              </h1>
              <p className="mt-2 text-muted-foreground">
                It was sent to {state.recipient || "a different email address"}. Sign in with that
                address to open it.
              </p>
              <div className="mt-6 flex justify-center">
                <Link to={`/login?returnTo=${returnTo}`} className={`${BUTTON} bg-primary text-primary-foreground hover:bg-primary/90`}>
                  Sign in with another account
                </Link>
              </div>
            </>
          )}

          {(state.status === "unpaid" || state.status === "missing") && (
            <>
              <h1 className="mt-3 font-display text-3xl font-extrabold text-foreground">
                {state.status === "unpaid" ? "This gift isn't ready yet" : "This gift link isn't valid"}
              </h1>
              <p className="mt-2 flex items-start justify-center gap-2 text-muted-foreground">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                {state.status === "unpaid"
                  ? "The payment for this gift hasn't been confirmed. If you sent it, check the checkout page, or contact us if you were charged."
                  : "Check the link in your email, or ask the person who sent it to send it again."}
              </p>
              <div className="mt-6 flex justify-center">
                <Link to="/books" className={`${BUTTON} border border-border bg-background text-foreground hover:bg-muted`}>
                  Browse the library
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}