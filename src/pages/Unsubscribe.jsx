import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, AlertTriangle, Loader2, MailX } from "lucide-react";

// One-click unsubscribe for the app's own emails. Reachable signed out, with
// no navigation around it, and reads its token from the URL fragment so the
// token never reaches a server log. The platform keeps the list of who
// unsubscribed and skips those addresses on every marketing send.

function isPreview() {
  try {
    return (
      window.self !== window.top ||
      /^preview(-sandbox)?--/.test(window.location.hostname)
    );
  } catch {
    return true;
  }
}

export default function Unsubscribe() {
  const [state, setState] = useState("checking");

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (!token) {
      setState(isPreview() ? "preview" : "invalid");
      return;
    }
    let alive = true;
    fetch("/api/app-emails/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        if (!alive) return;
        if (res.status === 400) setState("invalid");
        else if (res.ok) setState("done");
        else setState("error");
      })
      .catch(() => {
        if (alive) setState("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-5 py-16">
      <div className="w-full max-w-md rounded-2xl bg-card border border-border soft-shadow p-8 text-center">
        {state === "checking" && (
          <>
            <Loader2 className="w-8 h-8 text-primary mx-auto animate-spin" />
            <h1 className="mt-4 text-2xl font-extrabold text-foreground">One moment</h1>
            <p className="mt-2 text-muted-foreground">Updating your email settings.</p>
          </>
        )}

        {(state === "done" || state === "preview") && (
          <>
            <CheckCircle2 className="w-10 h-10 text-primary mx-auto" />
            <h1 className="mt-4 text-2xl font-extrabold text-foreground">You are unsubscribed</h1>
            <p className="mt-2 text-muted-foreground">
              We will stop sending these emails to this address. Receipts and password resets still
              arrive, since those are part of your account.
            </p>
            {state === "preview" && (
              <p className="mt-3 inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Preview
              </p>
            )}
            <div className="mt-6">
              <Link to="/" className="text-sm font-semibold text-primary hover:underline">
                Back to Access Labs Apps
              </Link>
            </div>
          </>
        )}

        {(state === "invalid" || state === "error") && (
          <>
            {state === "invalid" ? (
              <AlertTriangle className="w-10 h-10 text-accent-foreground mx-auto" />
            ) : (
              <MailX className="w-10 h-10 text-muted-foreground mx-auto" />
            )}
            <h1 className="mt-4 text-2xl font-extrabold text-foreground">
              {state === "invalid" ? "This link is not valid" : "We could not update that"}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {state === "invalid"
                ? "The unsubscribe link may have been cut short. Open it again from the email, or change your email setting in your account."
                : "Something went wrong on the way. You can try the link again, or change your email setting in your account."}
            </p>
            <div className="mt-6 flex flex-col items-center gap-3">
              {state === "error" && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  Try again
                </button>
              )}
              <Link to="/settings" className="text-sm font-semibold text-primary hover:underline">
                Email settings
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}