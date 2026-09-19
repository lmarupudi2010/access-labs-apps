import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useSiteSetting } from "@/hooks/useSiteSetting";
import { useAuth } from "@/lib/AuthContext";
import PageShell from "@/components/layout/PageShell";
import PageLoader from "@/components/layout/PageLoader";
import { hasText } from "@/lib/homeUtils";
import { isHttpUrl } from "@/lib/sanitize";
import PageReader from "@/components/reader/PageReader";
import { fetchReadAlongUrl } from "@/lib/readAlongToken";

// Orchestrator for the read-along experience. It NEVER mounts the page reader
// (which renders protected text) until access is confirmed server-side.
// Flow: verifyBookAccess (public metadata + access) -> redirect to external
// illustrated edition, locked state, or getBookReaderContent -> PageReader.
export default function ReadAlong() {
  const { bookId } = useParams();
  const { setting, loading: settingLoading } = useSiteSetting();
  const { isAuthenticated, user } = useAuth();
  const [book, setBook] = useState(null);
  const [content, setContent] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | checking | ready | locked | notfound | redirecting
  const [lockReason, setLockReason] = useState(null);
  const [initialPage, setInitialPage] = useState(1);

  // Read ?page= from the URL for "Continue Reading".
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = parseInt(params.get("page"), 10);
    setInitialPage(Number.isFinite(p) && p > 0 ? p : 1);
  }, []);

  // 1. Public metadata + access check (no story text returned).
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        const res = await base44.functions.invoke("verifyBookAccess", { bookId });
        if (cancelled) return;
        const data = res.data;
        if (!data || !data.book) {
          setStatus("notfound");
          return;
        }
        setBook(data.book);
        // External illustrated edition -> mint a gated token; if not entitled,
        // stay on this book's locked detail (never bounce away).
        if (isHttpUrl(data.book.readAlongUrl)) {
          try {
            const url = await fetchReadAlongUrl(bookId);
            if (cancelled) return;
            window.location.href = url;
            setStatus("redirecting");
          } catch {
            if (!cancelled) {
              setLockReason("no_entitlement");
              setStatus("locked");
            }
          }
          return;
        }
        if (!data.hasAccess) {
          setLockReason(data.reason || "no_access");
          setStatus("locked");
          return;
        }
        setStatus("checking");
      } catch {
        if (!cancelled) setStatus("notfound");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  // 2. Load protected content only once access is confirmed.
  useEffect(() => {
    if (status !== "checking") return;
    let cancelled = false;
    (async () => {
      const attempt = async () => {
        try {
          const r = await base44.functions.invoke("getBookReaderContent", { bookId });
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
        setContent(res.data);
        setStatus("ready");
      } else {
        setLockReason((res.data && res.data.reason) || "no_access");
        setStatus("locked");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, bookId, isAuthenticated]);

  if (settingLoading || status === "loading" || status === "checking" || status === "redirecting") {
    return <PageLoader />;
  }

  if (status === "notfound" || !book) {
    return (
      <PageShell setting={setting}>
        <div className="container-pad mx-auto max-w-xl py-16 text-center">
          <h1 className="text-2xl font-extrabold text-foreground">Book not found</h1>
          <Link to="/Catalog/Books" className="mt-4 inline-flex items-center gap-1.5 text-primary font-semibold">
            <ArrowLeft className="w-4 h-4" /> Back to books
          </Link>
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
          <h1 className="text-2xl md:text-3xl font-extrabold text-foreground">This story is locked</h1>
          <p className="mt-2 text-muted-foreground">
            {lockReason === "auth_required"
              ? "Sign in to access your library."
              : "Buy this book or subscribe to unlock the read-along experience."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={`/Catalog/Books/${book.id}`}
              className="px-5 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Unlock this book
            </Link>
            {!isAuthenticated && (
              <Link
                to="/login"
                className="px-5 py-3 rounded-xl bg-muted text-foreground font-semibold hover:bg-muted/70 transition-colors"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </PageShell>
    );
  }

  // ready — mount the focused page-by-page reader with protected content.
  return (
    <PageReader
      book={book}
      content={content}
      userId={user?.id}
      initialPage={initialPage}
      onExit={() => {
        window.location.href = `/Catalog/Books/${book.id}`;
      }}
    />
  );
}