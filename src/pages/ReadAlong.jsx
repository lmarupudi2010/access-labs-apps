import React, { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Headphones, Loader2, Lock, WifiOff } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { getProgress } from "@/lib/readerProgress";
import { readLocalProgress } from "@/lib/localProgress";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import { applyBookHead } from "@/lib/bookSeo";
import PageLoader from "@/components/layout/PageLoader";
import PageReader from "@/components/reader/PageReader";
import useClubMembership from "@/hooks/useClubMembership";
import AccessCodeForm from "@/components/reader/AccessCodeForm";
import { redeemPendingAccessCode } from "@/lib/pendingAccessCode";
import {
  applyPromoCode,
  promoAutoApplied,
  promoCodeFrom,
  promoPassToken,
  readPromoPass,
} from "@/lib/promoPass";
import ColoringBookPreview from "@/components/books/ColoringBookPreview";
import { isColoringBook } from "@/lib/coloringBooks";
import ProfileSwitcher from "@/components/profiles/ProfileSwitcher";
import { saveListenEdition } from "@/lib/listenEdition";
import { siblingEdition } from "@/lib/editionPairs";
import FictionLock from "@/components/books/FictionLock";
import { isRestrictedBook, readFictionUnlock } from "@/lib/restrictedBooks";
import { isTeluguAdultHealthBook } from "@/lib/adultHealthGuide";
import TotaEditionReader from "@/components/reader/TotaEditionReader";
import { isTotaBook } from "@/lib/totaEditions";
import ReadCapPrompt from "@/components/membership/ReadCapPrompt";
import BackToStories, { STORIES_PATH } from "@/components/reader/BackToStories";
import { bookCheckoutHref } from "@/lib/checkoutLinks";
import { digitalPriceOf, formatUsd } from "@/lib/bookPrices";

// Orchestrator for the read-along experience. It NEVER mounts the reader
// (which renders protected text/HTML) until access is confirmed server-side.
// Flow: verifyBookAccess (public metadata + access) -> locked state, or
// getBookReaderContent -> HtmlReader (per-story HTML) or PageReader (fallback).
export default function ReadAlong() {
  const { bookId } = useParams();
  // The edition on screen. Switching language swaps the book in place, so the
  // reader stays on the same address while the text changes.
  const [activeId, setActiveId] = useState(bookId);
  useEffect(() => {
    setActiveId(bookId);
  }, [bookId]);
  const { setting, loading: settingLoading } = useSiteSetting();
  const { isAuthenticated, user } = useAuth();
  const [book, setBook] = useState(null);
  const [content, setContent] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | checking | ready | locked | notfound
  const [pastHalf, setPastHalf] = useState(false);
  // A fiction novel stays locked until a grown-up passes the age check on this
  // device; the reader never mounts behind the lock.
  const [fictionOk, setFictionOk] = useState(readFictionUnlock);
  const [lockReason, setLockReason] = useState(null);
  const [initialPage, setInitialPage] = useState(1);
  // Bumped once a Club key is activated, so the access check runs again in place.
  const [checkNonce, setCheckNonce] = useState(0);
  // The free-week pass that opened the book, when one did: { code, expiresAt,
  // daysLeft }. Set from the server's own answer, never from storage.
  const [passInfo, setPassInfo] = useState(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState("");
  // A Club key older than 7 days is re-checked on open; if it is no longer active the
  // reader locks again and the membership page is offered.
  const { membershipLost } = useClubMembership({
    autoReverify: true,
  });
  // Tracks whether the URL carried an explicit ?page= (Continue Reading / Start
  // from Beginning). When absent, the reader resumes at the last-saved page.
  const explicitPageRef = useRef(false);

  // Read ?page= from the URL for "Continue Reading".
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = parseInt(params.get("page"), 10);
    if (Number.isFinite(p) && p > 0) {
      explicitPageRef.current = true;
      setInitialPage(p);
    } else {
      explicitPageRef.current = false;
      setInitialPage(1);
    }
  }, []);

  // 1. Public metadata + access check (no story text returned).
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    (async () => {
      // Offline path: if a downloaded copy exists, load it directly without
      // a server entitlement check (access was verified at download time).
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        try {
          const { getOfflineContent } = await import("@/lib/offlineLibrary");
          const offlineContent = await getOfflineContent(activeId);
          if (cancelled) return;
          if (offlineContent) {
            setBook(offlineContent.book || { id: activeId, title: "Offline book" });
            setContent(offlineContent);
            setStatus("ready");
            return;
          }
          // Offline with no downloaded copy: say so plainly instead of letting a
          // failed network call look like a missing book.
          setStatus("offline_missing");
          return;
        } catch {}
      }
      // Online path: verify access server-side.
      try {
        const res = await base44.functions.invoke("verifyBookAccess", {
          bookId: activeId,
          // Empty unless this browser holds a free-week pass.
          guestPassToken: promoPassToken(),
        });
        if (cancelled) return;
        const data = res.data;
        if (!data || !data.book) {
          setStatus("notfound");
          return;
        }
        setBook(data.book);
        setPassInfo(data.hasAccess ? data.guestPass || null : null);
        // A coloring book is a printable with nothing to narrate: show the silent
        // page-flip preview with Download PDF / Print instead of the reader.
        if (isColoringBook(data.book)) {
          setStatus("preview");
          return;
        }
        // Free half stories: a guest gets the first half from the server, then
        // must sign in. A signed-in reader follows the normal access check.
        const halfSample =
          new URLSearchParams(window.location.search).get("sample") === "half" && !isAuthenticated;
        if (halfSample && data.reason !== "read_along_disabled") {
          setStatus("checking");
          return;
        }
        // A member past the plan's monthly book cap still gets the sample; the
        // reader then shows the top-up.
        if (!data.hasAccess && data.reason === "book_limit_reached") {
          setStatus("checking");
          return;
        }
        if (!data.hasAccess) {
          setLockReason(data.reason || "no_access");
          setStatus("locked");
          return;
        }
        // An Ask Tota book holds the author's own HTML editions, which this
        // reader renders itself, so an entitled reader (purchase, membership or
        // a valid guest pass) opens on that path. Without access it falls
        // through to the same lock as any other paid book.
        if (isTotaBook(data.book)) {
          setStatus("tota");
          return;
        }
        setStatus("checking");
      } catch {
        if (cancelled) return;
        // The browser may still believe it is online while the request fails.
        // A saved copy opens anyway; without one, say the book needs internet.
        try {
          const { getOfflineContent } = await import("@/lib/offlineLibrary");
          const offlineContent = await getOfflineContent(activeId);
          if (cancelled) return;
          if (offlineContent) {
            setBook(offlineContent.book || { id: activeId, title: "Offline book" });
            setContent(offlineContent);
            setStatus("ready");
            return;
          }
        } catch {}
        setStatus(navigator.onLine === false ? "offline_missing" : "notfound");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId, checkNonce, isAuthenticated]);

  // A visitor who typed a valid code before signing up gets it applied the
  // moment they come back signed in, so nobody has to enter it twice.
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    redeemPendingAccessCode().then((applied) => {
      if (applied && !cancelled) setCheckNonce((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // A printed QR scan carries ?source=qr: redeem the site's free-week promo once
  // for this browser and let the normal access check open the book, so a scan
  // reaches narration with no typing and no account. A refusal (the code used
  // up, or switched off) simply leaves the locked state below.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("source") !== "qr") return;
    if (readPromoPass() || promoAutoApplied()) return;
    let cancelled = false;
    (async () => {
      setPromoBusy(true);
      const result = await applyPromoCode(promoCodeFrom(setting)).catch(() => ({ ok: false }));
      if (cancelled) return;
      setPromoBusy(false);
      if (result.ok) setCheckNonce((n) => n + 1);
    })();
    return () => {
      cancelled = true;
    };
  }, [setting]);

  // The one-tap free week: redeem the site's promo for this browser, then run
  // the access check again in place, so the reader opens on this same book with
  // no reload and nothing to type.
  const startFreeWeek = async () => {
    if (promoBusy) return;
    setPromoBusy(true);
    setPromoError("");
    const result = await applyPromoCode(promoCodeFrom(setting)).catch(() => ({ ok: false }));
    setPromoBusy(false);
    if (result.ok) {
      setCheckNonce((n) => n + 1);
      return;
    }
    setPromoError(
      result.reason === "code_exhausted"
        ? "The free week has been claimed by as many readers as it can take. Enter a code below, or see the plans."
        : "We couldn't start the free week just now. Enter a code below, or see the plans."
    );
  };

  // A Club key that no longer verifies locks the reader again.
  useEffect(() => {
    if (membershipLost) {
      setLockReason("club_inactive");
      setStatus("locked");
    }
  }, [membershipLost]);

  // 2. Load protected content only once access is confirmed.
  useEffect(() => {
    if (status !== "checking") return;
    let cancelled = false;
    (async () => {
      const attempt = async () => {
        try {
          const halfSample =
            new URLSearchParams(window.location.search).get("sample") === "half" && !isAuthenticated;
          const r = await base44.functions.invoke("getBookReaderContent", {
            bookId: activeId,
            guestPassToken: promoPassToken(),
            ...(halfSample ? { sample: "half" } : {}),
          });
          return { data: r.data, status: r.status };
        } catch (e) {
          return {
            data: e && e.response && e.response.data,
            status: (e && e.response && e.response.status) || 0,
          };
        }
      };
      let res = await attempt();
      // Retry once shortly after checkout — the webhook may still be processing.
      if (
        (!res.data || !res.data.hasAccess) &&
        isAuthenticated &&
        res.data &&
        res.data.reason === "no_entitlement"
      ) {
        await new Promise((r) => setTimeout(r, 2000));
        if (cancelled) return;
        res = await attempt();
      }
      if (cancelled) return;
      if (res.data && res.data.hasAccess) {
        // Resume: when no explicit page was requested and this is the
        // page-by-page reader (no immersive HTML), jump to the reader's
        // last-saved page from ReadingProgress before mounting the reader.
        if (!explicitPageRef.current && !res.data.readerHtml) {
          // Signed in, the reader's own record resumes the book; signed out, the
          // copy this device kept does, so the reader opens where it was left.
          if (isAuthenticated) {
            const p = await getProgress(activeId);
            if (cancelled) return;
            if (p && (p.currentPage || p.highestPage)) {
              setInitialPage(Math.max(1, p.currentPage || p.highestPage || 1));
            }
          } else {
            const local = readLocalProgress().find((row) => row.book_id === activeId);
            if (local && local.last_page) setInitialPage(Math.max(1, Number(local.last_page) || 1));
          }
        }
        if (cancelled) return;
        if (res.data.halfPreview) {
          const cap = (res.data.pages || []).length || 1;
          setInitialPage((page) => Math.min(Math.max(1, page || 1), cap));
        }
        setContent(res.data);
        setStatus("ready");
      } else {
        setLockReason((res.data && (res.data.reason || res.data.error)) || "no_access");
        setStatus("locked");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, activeId, isAuthenticated]);

  // The same work in the other language, looked up from the book's own record,
  // so the switch appears only when the catalogue really holds both editions.
  const [sibling, setSibling] = useState(null);
  useEffect(() => {
    setSibling(null);
    const target = siblingEdition(book);
    if (!target) return undefined;
    let cancelled = false;
    base44.entities.Book.filter({ slug: target.slug }, { limit: 1 })
      .then((page) => {
        const rows = Array.isArray(page) ? page : page?.items || [];
        if (cancelled || !rows[0]) return;
        setSibling({
          id: rows[0].id,
          switchLanguage: target.language,
          switchLabel: target.label,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [book]);

  // The books either side of this one in its series, so the reader's control
  // panel can offer the next and previous title without leaving the book.
  const [neighbours, setNeighbours] = useState({ prev: null, next: null });
  useEffect(() => {
    setNeighbours({ prev: null, next: null });
    if (!book?.id || !book?.series) return undefined;
    let cancelled = false;
    base44.entities.Book.filter(
      { isPublished: true, series: book.series },
      { sort: "series_number", limit: 50 }
    )
      .then((page) => {
        if (cancelled) return;
        const rows = Array.isArray(page) ? page : page?.items || [];
        const at = rows.findIndex((row) => row.id === book.id);
        if (at < 0) return;
        const pick = (row) => (row ? { id: row.id, title: row.title } : null);
        setNeighbours({ prev: pick(rows[at - 1]), next: pick(rows[at + 1]) });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [book?.id, book?.series]);

  // The reader carries the book's own head — its title, blurb, share card and
  // schema — and points its canonical at the book's page, which is the address
  // that holds the same title for everyone. Re-applied when the edition changes.
  useEffect(() => {
    if (!book) return undefined;
    return applyBookHead(book, {
      path: book.slug ? `/books/${book.slug}` : `/books/${book.id}`,
    });
  }, [book]);

  // A long book is a book, never a story: the wording follows the length of the
  // title the reader is opening.
  const bookNoun = Number(book?.pageCount) > 100 ? "book" : "story";

  // The way out of every reader: back to the stories list. A book page is not a
  // place to leave a reader, and a bare book id is not a page at all.
  const backToStories = () => {
    window.location.href = STORIES_PATH;
  };

  if (settingLoading || status === "loading" || status === "checking") {
    return (
      <>
        <div className="fixed left-3 top-3 z-50">
          <BackToStories variant="button" />
        </div>
        <PageLoader />
      </>
    );
  }

  if (book && (isRestrictedBook(book) || isTeluguAdultHealthBook(book)) && !fictionOk) {
    return (
      <PageShell setting={setting}>
        <FictionLock book={book} onUnlock={() => setFictionOk(true)} />
      </PageShell>
    );
  }

  if (status === "offline_missing") {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-muted text-muted-foreground mb-5">
            <WifiOff className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <h1 className="text-2xl font-extrabold text-foreground">Needs internet</h1>
          <p className="mt-2 text-muted-foreground">
            This book isn&rsquo;t saved on this device, so it can&rsquo;t open without a
            connection. Reconnect to read it, or save it for offline reading the next time
            you&rsquo;re online.
          </p>
          <Link to="/read-along-library" className="mt-6 inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold">
            Your offline books
          </Link>
          <div className="mt-4">
            <BackToStories variant="button" />
          </div>
        </div>
      </PageShell>
    );
  }

  if (status === "notfound" || !book) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">Book not found</h1>
          <div className="mt-4 flex justify-center">
            <BackToStories variant="button" />
          </div>
        </div>
      </PageShell>
    );
  }

  if (status === "preview") {
    return (
      <PageShell setting={setting}>
        <ColoringBookPreview book={book} />
      </PageShell>
    );
  }

  // The Ask Tota editions: the author's spreads, turned by this reader.
  if (status === "tota") {
    return <TotaEditionReader book={book} userId={user?.id} onExit={backToStories} />;
  }

  if (pastHalf && content?.limitReached) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16">
          <h1 className="text-center text-2xl md:text-3xl font-extrabold text-foreground">
            That&rsquo;s the end of the sample
          </h1>
          <ReadCapPrompt readCap={content.readCap} className="mt-6" />
        </div>
      </PageShell>
    );
  }

  if (pastHalf) {
    const price = digitalPriceOf(book);
    const priceLabel = price ? formatUsd(price) : "";
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-muted text-muted-foreground mb-5">
            <Lock className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">That&rsquo;s the end of the sample</h1>
          <p className="mt-2 text-muted-foreground">
            The rest of {book.title} stays locked.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/membership"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold"
            >
              Read with a plan
            </Link>
            {!book.isFree && (
              <Link
                to={bookCheckoutHref(book.id)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-border bg-card font-semibold text-foreground"
              >
                Buy this book{priceLabel ? ` ${priceLabel}` : ""}
              </Link>
            )}
          </div>
        </div>
      </PageShell>
    );
  }

  if (status === "locked") {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-muted text-muted-foreground mb-5">
            <Lock className="w-8 h-8" strokeWidth={1.5} />
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">
            {lockReason === "no_sample" ? "This book has no sample pages" : `This ${bookNoun} is locked`}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {lockReason === "no_sample"
              ? "There are no first pages to open for this book."
              : lockReason === "club_inactive"
                ? "Your membership is no longer active. Rejoin on the membership page to keep listening."
                : "Listen free for 7 days — no account, no card. Or enter a code you were given."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={startFreeWeek}
              disabled={promoBusy}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-accent text-accent-foreground font-semibold hover:bg-accent/90 transition-colors disabled:opacity-70"
            >
              {promoBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Headphones className="w-4 h-4" strokeWidth={1.8} />
              )}
              {promoBusy ? "Opening…" : "Listen free for 7 days"}
            </button>
            <Link
              to="/membership"
              className="px-5 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
            >
              Membership plans
            </Link>
            {!isAuthenticated && (
              <Link
                to={`/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`}
                className="px-5 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
              >
                Sign in
              </Link>
            )}
          </div>
          {promoError ? (
            <p className="mt-3 text-sm font-semibold text-destructive">{promoError}</p>
          ) : null}
          <AccessCodeForm onRedeemed={() => setCheckNonce((n) => n + 1)} />
          {/* A locked book still lets the reader leave it, in one named tap. */}
          <div className="mt-6 flex justify-center">
            <BackToStories variant="button" />
          </div>
        </div>
      </PageShell>
    );
  }

  // ready — page-by-page reader with mode selection, word-by-word highlighting,
  // and browser Web Speech narration. The embedded HTML reader is bypassed so
  // all books use the new-generation read-along experience.
  // A printed QR scan, or a cover clicked on the home page, asks the reader to
  // start on audio rather than the chooser.
  const readerParams = new URLSearchParams(window.location.search);
  const scannedQr =
    readerParams.get("source") === "qr" || readerParams.get("mode") === "readToMe";
  // What opened the book, in plain words: a free week, with the way to see what
  // comes after it. The reader lays this out in its own flow, so it never covers
  // the page on a long book.
  const passNotice = passInfo ? (
    <div className="rounded-xl border border-[#1C2B2B]/10 bg-white/85 px-4 py-1.5 text-center backdrop-blur">
      <p className="text-[13px] font-semibold text-[#1C2B2B]">
        Listening free for 7 days{passInfo.code ? ` with ${passInfo.code}` : ""}. No card, no plan.{" "}
        <Link
          to="/membership"
          className="font-semibold text-[#2D6A6A] underline underline-offset-2"
        >
          What comes after the week
        </Link>
      </p>
    </div>
  ) : null;

  // The other language of the same work, when the catalogue holds one: the
  // header offers it as a switch that swaps the text in place.
  const switchEdition = () => {
    if (!sibling) return;
    saveListenEdition(sibling.switchLanguage);
    setActiveId(sibling.id);
  };
  const editionSwitch = sibling
    ? { label: sibling.switchLabel, onClick: switchEdition }
    : null;

  return (
    <PageReader
      key={book?.id}
      book={book}
      content={content}
      userId={user?.id}
      initialPage={initialPage}
      pdfSignedUrl={content?.pdfSignedUrl}
      onExit={backToStories}
      autoListen={scannedQr}
      notice={passNotice}
      inlineNotice={
        content?.limitReached ? <ReadCapPrompt readCap={content.readCap} compact /> : null
      }
      languageSwitch={editionSwitch}
      prevBook={neighbours.prev}
      nextBook={neighbours.next}
      freeUntilIndex={content?.halfPreview ? Math.max(0, (content.pages || []).length - 1) : null}
      onPassHalfway={() => setPastHalf(true)}
      // Who is reading. Switching profile re-scopes progress, sessions,
      // favourites and badges; reloading is what re-reads that progress.
      renderProfileSwitcher={(props) => (
        <ProfileSwitcher {...props} onSwitch={() => window.location.reload()} />
      )}
    />
  );
}